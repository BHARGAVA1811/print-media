import { useId, useRef } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import './FileUpload.css';

export function FileUpload({
  label = 'Design File',
  accept = '.pdf,.jpg,.jpeg,.png,.cdr,.ai,.eps',
  file = null,
  onChange,
  helperText = 'Upload ad creative / artwork (PDF, PNG, JPG, CDR)',
  required = false,
  className = '',
}) {
  const inputRef = useRef(null);
  const inputId = useId();

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0] || null;
    onChange?.(selected);
  };

  const handleClear = () => {
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    onChange?.(null);
  };

  return (
    <div className={`ui-upload ${className}`}>
      {label && (
        <label className="ui-upload__label" htmlFor={inputId}>
          <span>{label}</span>
          {required && <span className="ui-upload__required">*</span>}
        </label>
      )}
      <div className="ui-upload__box">
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="ui-upload__native"
        />
        {!file ? (
          <button
            type="button"
            className="ui-upload__trigger"
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={16} />
            <span>Browse Design File...</span>
          </button>
        ) : (
          <div className="ui-upload__file">
            <FileText size={16} className="ui-upload__file-icon" />
            <span className="ui-upload__file-name">{file.name}</span>
            <button
              type="button"
              className="ui-upload__clear"
              onClick={handleClear}
              aria-label="Remove file"
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
      {helperText && <p className="ui-upload__helper">{helperText}</p>}
    </div>
  );
}

export default FileUpload;
