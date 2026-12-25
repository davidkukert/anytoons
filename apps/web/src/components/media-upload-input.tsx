"use client";

import React, { useRef, useState } from "react";
import { CheckCircle2, Loader2, UploadCloud } from "lucide-react";
import type { MediaUploadFolder, PresignResponseDTO } from "@anytoons/shared";
import { apiFetch } from "@/lib/api";

export interface UploadedStorageFile {
  key: string;
  publicUrl: string;
}

export async function uploadFileToStorage(
  file: File,
  folder: MediaUploadFolder,
  onProgress?: (percent: number) => void
): Promise<UploadedStorageFile> {
  const contentType = file.type || "application/octet-stream";
  const presign = await apiFetch<PresignResponseDTO>("/api/admin/storage/presign", {
    method: "POST",
    body: JSON.stringify({
      folder,
      filename: file.name,
      contentType,
    }),
  });

  if (!presign.configured || !presign.uploadUrl) {
    throw new Error(
      presign.message ||
        "Storage S3/R2/MinIO não está configurado no servidor."
    );
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", presign.uploadUrl!, true);
    xhr.setRequestHeader("Content-Type", contentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(
          new Error(
            `Falha no upload para o storage (HTTP ${xhr.status}). Verifique se o MinIO/S3 está rodando e com CORS liberado.`
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          "Erro de rede/CORS ao enviar para o storage S3/MinIO. Execute `bun run infra:up` para iniciar o MinIO."
        )
      );
    };

    xhr.send(file);
  });

  return {
    key: presign.key,
    publicUrl: presign.publicUrl,
  };
}

interface MediaUploadInputProps {
  label: string;
  folder: MediaUploadFolder;
  value: string;
  onChange: (url: string, storageKey?: string) => void;
  accept?: string;
  placeholder?: string;
  required?: boolean;
}

export function MediaUploadInput({
  label,
  folder,
  value,
  onChange,
  accept,
  placeholder,
  required,
}: MediaUploadInputProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setProgress(0);
    setError(null);
    setDone(false);
    try {
      const uploaded = await uploadFileToStorage(file, folder, setProgress);
      onChange(uploaded.publicUrl, uploaded.key);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao enviar arquivo.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-zinc-400">
          {label} {required ? "*" : ""}
        </label>
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-semibold text-cyan-300 transition hover:bg-cyan-500/20 disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <UploadCloud className="h-3 w-3" />
          )}
          {uploading ? `Enviando ${progress}%` : "Upload S3/MinIO"}
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={(e) => handleFile(e.target.files?.[0])}
        className="hidden"
      />

      <input
        type="text"
        required={required}
        value={value}
        onChange={(e) => {
          setDone(false);
          onChange(e.target.value);
        }}
        placeholder={placeholder || "https://... ou faça upload acima"}
        className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white placeholder-zinc-600 outline-none focus:border-orange-500"
      />

      {uploading && (
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-cyan-400 transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {done && !uploading && (
        <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-400">
          <CheckCircle2 className="h-3 w-3" />
          Arquivo enviado para o storage com sucesso.
        </p>
      )}

      {error && <p className="mt-1 text-[11px] text-rose-400">{error}</p>}
    </div>
  );
}
