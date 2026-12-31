import { useEffect, useId, useRef, useState } from 'react';
import { Eye, FileText, Image as ImageIcon, Info, Trash2, Upload } from 'lucide-react';
import Button from './Button';
import Modal from './Modal';
import FormSection from './FormSection';
import {
  ALLOWED_DESIGN_EXTENSIONS,
  MAX_DESIGN_FILE_BYTES,
  attachmentService,
  formatFileSize,
} from '../services/attachmentService';
import './OrderAttachmentUpload.css';

export function OrderAttachmentUpload({
  attachments = [],
  onAddAttachment,
  onRemoveAttachment,
  onError,
  disabled = false,
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [previewMap, setPreviewMap] = useState({});
  const [previewTarget, setPreviewTarget] = useState(null);

  useEffect(() => {
    let active = true;
    const createdUrls = [];

    Promise.all(
      attachments.map(async (att) => {
        const url = await attachmentService.getPreviewUrl(att.id);
        if (url) createdUrls.push(url);
        return [att.id, url];
      })
    ).then((pairs) => {
      if (!active) {
        createdUrls.forEach((u) => URL.revokeObjectURL(u));
        return;
      }
      setPreviewMap(Object.fromEntries(pairs));
    });

    return () => {
      active = false;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [attachments]);

  const handleFiles = async (fileList) => {
    if (disabled || !fileList?.length) return;
    for (const file of Array.from(fileList)) {
      try {
        const saved = await attachmentService.saveAttachment(file, MAX_DESIGN_FILE_BYTES);
        onAddAttachment?.(saved);
      } catch (err) {
        onError?.(err.message);
      }
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <FormSection
      title="Section B — Design File / Creative Artwork"
      subtitle="Attach client artwork or layout reference (PDF, JPG, JPEG, PNG up to 5 MB)."
      badge={`${attachments.length} file${attachments.length === 1 ? '' : 's'}`}
    >
      {!disabled && (
        <div
          className={`ui-order-upload__dropzone ${dragging ? 'is-dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer?.files);
          }}
        >
          <input
            id={inputId}
            ref={inputRef}
            type="file"
            accept={ALLOWED_DESIGN_EXTENSIONS.map((ext) => `.${ext}`).join(',')}
            multiple
            className="ui-order-upload__native"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <Upload size={22} className="ui-order-upload__icon" />
          <div className="ui-order-upload__prompt">
            <strong>Drag &amp; drop design file here</strong>
            <span>Allowed formats: PDF, JPG, JPEG, PNG (max 5 MB per file)</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
          >
            Browse Files
          </Button>
        </div>
      )}

      {attachments.length > 0 ? (
        <div className="ui-order-upload__list">
          {attachments.map((att) => {
            const isImage = att.mimeType?.startsWith('image/');
            const previewUrl = previewMap[att.id] || null;
            return (
              <div key={att.id} className="ui-order-upload__item">
                <div className="ui-order-upload__thumb">
                  {isImage && previewUrl ? (
                    <img src={previewUrl} alt={att.name} />
                  ) : isImage ? (
                    <ImageIcon size={20} />
                  ) : (
                    <FileText size={20} />
                  )}
                </div>

                <div className="ui-order-upload__meta">
                  <strong title={att.name}>{att.name}</strong>
                  <span>
                    {(att.extension || 'file').toUpperCase()} · {formatFileSize(att.size)} ·{' '}
                    {att.storageMode === 'server'
                      ? 'Stored on server'
                      : att.storageMode === 'indexeddb'
                        ? 'Stored in browser IndexedDB'
                        : 'Seeded reference metadata'}
                  </span>
                </div>

                <div className="ui-order-upload__item-actions">
                  {previewUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={Eye}
                      onClick={() => setPreviewTarget({ ...att, previewUrl })}
                    >
                      Preview
                    </Button>
                  )}
                  {!disabled && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={Trash2}
                      onClick={() => onRemoveAttachment?.(att.id)}
                      aria-label={`Remove ${att.name}`}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      <p className="ui-order-upload__disclaimer">
        <Info size={13} />
        <span>
          Demonstration storage: file binaries are saved locally in browser IndexedDB (never LocalStorage)
          and are not uploaded to a remote server. Prepared for ASP.NET Core multipart upload integration.
        </span>
      </p>

      <Modal
        isOpen={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        title={previewTarget?.name || 'Attachment Preview'}
        size="lg"
      >
        {previewTarget?.mimeType?.startsWith('image/') ? (
          <div className="ui-order-upload__modal-img">
            <img src={previewTarget.previewUrl} alt={previewTarget.name} />
          </div>
        ) : (
          <div className="ui-order-upload__modal-pdf">
            <iframe src={previewTarget?.previewUrl} title={previewTarget?.name} />
          </div>
        )}
      </Modal>
    </FormSection>
  );
}

export default OrderAttachmentUpload;
