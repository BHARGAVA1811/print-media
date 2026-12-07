import { useState } from 'react';
import { Download, Eye, FileText, Paperclip, Trash2, Upload } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import {
  formatFileSize,
  supplierBillAttachmentService,
} from '../services/supplierBillAttachmentService';
import { useToast } from '../hooks/useToast';
import './SupplierBillAttachment.css';

export function SupplierBillAttachment({
  attachments = [],
  disabled = false,
  onUploadComplete,
  onRemove,
}) {
  const { addToast } = useToast();
  const [uploading, setUploading] = useState(false);
  const [previewData, setPreviewData] = useState(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const meta = await supplierBillAttachmentService.uploadAttachment(file);
      onUploadComplete?.(meta);
      addToast({ type: 'success', title: 'Supplier Invoice Attached', message: meta.name });
    } catch (err) {
      addToast({ type: 'error', title: 'Upload Rejected', message: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handlePreview = async (att) => {
    const url = await supplierBillAttachmentService.getAttachmentUrl(att.id);
    if (!url) {
      addToast({
        type: 'warning',
        title: 'Preview Unavailable',
        message: 'Binary attachment was uploaded in another browser session or database.',
      });
      return;
    }
    setPreviewData({ ...att, url });
  };

  return (
    <section className="ui-sb-attach-card">
      <div className="ui-sb-attach-card__head">
        <div>
          <h3>Original Supplier Invoice Attachment</h3>
          <p>
            Upload scanned vendor invoice (PDF, JPG, JPEG, PNG ≤ 5 MB). Stored in IndexedDB — never
            stored as bloated LocalStorage strings.
          </p>
        </div>

        {!disabled ? (
          <label className={`ui-sb-upload-btn ${uploading ? 'is-busy' : ''}`}>
            <Upload size={14} />
            <span>{uploading ? 'Uploading...' : 'Attach Supplier Invoice'}</span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              disabled={uploading}
              onChange={handleFileChange}
            />
          </label>
        ) : null}
      </div>

      {attachments.length === 0 ? (
        <div className="ui-sb-attach-empty">
          <Paperclip size={15} />
          <span>No original supplier invoice attached yet.</span>
        </div>
      ) : (
        <ul className="ui-sb-attach-list">
          {attachments.map((att) => (
            <li key={att.id}>
              <div className="ui-sb-attach-info">
                <FileText size={16} />
                <div>
                  <strong>{att.name}</strong>
                  <small>
                    {formatFileSize(att.size)} · {att.storageMode || 'indexeddb'}
                  </small>
                </div>
              </div>
              <div className="ui-sb-attach-acts">
                <Button type="button" variant="outline" size="sm" icon={Eye} onClick={() => handlePreview(att)}>
                  View Original
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={Download}
                  onClick={() =>
                    supplierBillAttachmentService
                      .downloadAttachment(att)
                      .catch((err) => addToast({ type: 'error', title: 'Download Failed', message: err.message }))
                  }
                >
                  Download
                </Button>
                {!disabled && onRemove ? (
                  <button
                    type="button"
                    className="ui-sb-attach-del"
                    title="Remove Attachment from Draft"
                    onClick={() => onRemove(att.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        isOpen={Boolean(previewData)}
        onClose={() => {
          if (previewData?.url) URL.revokeObjectURL(previewData.url);
          setPreviewData(null);
        }}
        title={`Original Supplier Invoice — ${previewData?.name || ''}`}
        size="lg"
      >
        {previewData ? (
          previewData.extension === 'pdf' ? (
            <iframe
              src={previewData.url}
              title={previewData.name}
              style={{ width: '100%', height: '68vh', border: '1px solid #cbd5e1', borderRadius: 6 }}
            />
          ) : (
            <div style={{ textAlign: 'center' }}>
              <img
                src={previewData.url}
                alt={previewData.name}
                style={{ maxWidth: '100%', maxHeight: '68vh', borderRadius: 6 }}
              />
            </div>
          )
        ) : null}
      </Modal>
    </section>
  );
}

export default SupplierBillAttachment;
