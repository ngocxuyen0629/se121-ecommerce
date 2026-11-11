import { useRef, useState, type DragEvent, type FC } from 'react';
import { CloudUpload, Eye, FileText, LoaderCircle, RefreshCw, Trash2, CircleCheck } from 'lucide-react';

export interface DocValue {
  url: string;
  fileName: string;
  size?: number;
}

interface FileUploadSlotProps {
  id: string;
  label: string;
  hint: string;
  required?: boolean;
  optional?: boolean;
  compact?: boolean;
  value?: DocValue;
  uploading?: boolean;
  error?: string;
  onSelect: (file: File) => void;
  onRemove: () => void;
}

const ACCEPTED_FILE_TYPES = '.jpg,.jpeg,.png,.webp,.pdf';

const formatFileSize = (bytes?: number): string => {
  if (!bytes) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

export const FileUploadSlot: FC<FileUploadSlotProps> = ({
  id,
  label,
  hint,
  required,
  optional,
  compact,
  value,
  uploading,
  error,
  onSelect,
  onRemove,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const openPicker = () => inputRef.current?.click();

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onSelect(file);
  };

  const hiddenInput = (
    <input
      ref={inputRef}
      id={id}
      type="file"
      accept={ACCEPTED_FILE_TYPES}
      hidden
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) onSelect(file);
        e.target.value = '';
      }}
    />
  );

  return (
    <div className={`vreg-upload ${error ? 'vreg-upload--error' : ''}`}>
      <div className="vreg-upload__label-row">
        <label htmlFor={id} className="vreg-label">
          {label} {required && <span className="vreg-required">*</span>}
        </label>
        {optional && <span className="vreg-optional">Không bắt buộc</span>}
      </div>

      {hiddenInput}

      {value ? (
        <div className="vreg-upload__file">
          <div className="vreg-upload__file-icon">
            <FileText size={20} />
          </div>
          <div className="vreg-upload__file-info">
            <span className="vreg-upload__file-name" title={value.fileName}>
              {value.fileName}
            </span>
            <span className="vreg-upload__file-meta">
              {value.size ? `${formatFileSize(value.size)} · ` : ''}Đã tải lên thành công
            </span>
          </div>
          <span className="vreg-chip vreg-chip--success">
            <CircleCheck size={12} /> Đã tải lên
          </span>
          <div className="vreg-upload__actions">
            <a href={value.url} target="_blank" rel="noreferrer" className="vreg-btn-mini">
              <Eye size={13} /> Xem
            </a>
            <button type="button" className="vreg-btn-mini" onClick={openPicker} disabled={uploading}>
              {uploading ? <LoaderCircle size={13} className="vreg-spin" /> : <RefreshCw size={13} />} Thay
            </button>
            <button type="button" className="vreg-btn-mini vreg-btn-mini--danger" onClick={onRemove}>
              <Trash2 size={13} /> Xóa
            </button>
          </div>
        </div>
      ) : compact ? (
        <div className="vreg-upload__compact">
          <span>{uploading ? 'Đang tải lên...' : hint}</span>
          <button type="button" className="vreg-link-btn" onClick={openPicker} disabled={uploading}>
            {uploading ? <LoaderCircle size={14} className="vreg-spin" /> : <CloudUpload size={14} />} Tải tệp lên
          </button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          className={`vreg-upload__drop ${dragging ? 'vreg-upload__drop--active' : ''}`}
          onClick={openPicker}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openPicker();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          {uploading ? (
            <>
              <LoaderCircle size={26} className="vreg-spin vreg-upload__drop-icon" />
              <strong>Đang tải tệp lên...</strong>
            </>
          ) : (
            <>
              <CloudUpload size={26} className="vreg-upload__drop-icon" />
              <strong>
                Kéo thả tệp vào đây hoặc <span className="vreg-upload__drop-link">bấm để chọn tệp</span>
              </strong>
              <span>{hint}</span>
            </>
          )}
        </div>
      )}

      {error && <p className="vreg-error">{error}</p>}
    </div>
  );
};
