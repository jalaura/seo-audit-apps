import { useCallback, useState } from 'react'
import { Upload, X, File, Image } from 'lucide-react'
import { cn } from '../../lib/utils'

interface FileUploadProps {
  label?: string
  accept?: string
  multiple?: boolean
  maxFiles?: number
  maxSize?: number // in MB
  onChange: (files: File[]) => void
  error?: string
  helperText?: string
}

export default function FileUpload({
  label,
  accept = 'image/*',
  multiple = false,
  maxFiles = 5,
  maxSize = 10,
  onChange,
  error,
  helperText,
}: FileUploadProps) {
  const [files, setFiles] = useState<File[]>([])
  const [dragOver, setDragOver] = useState(false)

  const handleFiles = useCallback(
    (newFiles: FileList | null) => {
      if (!newFiles) return

      const fileArray = Array.from(newFiles)
      const validFiles = fileArray.filter((file) => {
        if (file.size > maxSize * 1024 * 1024) {
          return false
        }
        return true
      })

      const updatedFiles = multiple
        ? [...files, ...validFiles].slice(0, maxFiles)
        : validFiles.slice(0, 1)

      setFiles(updatedFiles)
      onChange(updatedFiles)
    },
    [files, maxFiles, maxSize, multiple, onChange]
  )

  const removeFile = (index: number) => {
    const updatedFiles = files.filter((_, i) => i !== index)
    setFiles(updatedFiles)
    onChange(updatedFiles)
  }

  const isImage = (file: File) => file.type.startsWith('image/')

  return (
    <div className="w-full">
      {label && <label className="label">{label}</label>}

      <div
        className={cn(
          'relative border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer',
          dragOver ? 'border-brand-500 bg-brand-50' : 'border-surface-300 hover:border-surface-400',
          error && 'border-red-500'
        )}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          handleFiles(e.dataTransfer.files)
        }}
        onClick={() => document.getElementById('file-input')?.click()}
      >
        <input
          id="file-input"
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />

        <Upload className="w-8 h-8 mx-auto text-surface-400 mb-2" />
        <p className="text-sm text-surface-600">
          <span className="font-medium text-brand-600">Click to upload</span> or drag and drop
        </p>
        <p className="text-xs text-surface-500 mt-1">
          {accept.includes('image') ? 'PNG, JPG, GIF' : 'Any file'} up to {maxSize}MB
        </p>
      </div>

      {files.length > 0 && (
        <div className="mt-3 space-y-2">
          {files.map((file, index) => (
            <div
              key={index}
              className="flex items-center gap-3 p-2 bg-surface-50 rounded-lg"
            >
              {isImage(file) ? (
                <Image className="w-5 h-5 text-surface-500" />
              ) : (
                <File className="w-5 h-5 text-surface-500" />
              )}
              <span className="flex-1 text-sm text-surface-700 truncate">{file.name}</span>
              <span className="text-xs text-surface-500">
                {(file.size / 1024 / 1024).toFixed(2)} MB
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  removeFile(index)
                }}
                className="p-1 rounded hover:bg-surface-200 text-surface-400 hover:text-surface-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      {helperText && !error && <p className="mt-1 text-sm text-surface-500">{helperText}</p>}
    </div>
  )
}
