import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import Button from '../../Button';
import './DocumentToolbar.css';

export function DocumentToolbar({
  currentPage = 1,
  totalPages = 1,
  isEstimatedPagination = true,
  onPrevPage,
  onNextPage,
  zoom = 100,
  fitMode = 'custom', // 'custom' | 'fit-width' | 'fit-page'
  onZoomIn,
  onZoomOut,
  onFitWidth,
  onFitPage,
  onResetZoom,
  isFullScreen = false,
  onToggleFullScreen,
  templateId = 'corporate-blue',
  onChangeTemplate,
  paperSize = 'A4',
  orientation = 'portrait',
  onChangePaperSize,
  onChangeOrientation,
}) {
  return (
    <div className="ui-doc-toolbar ui-doc-noprint" role="toolbar" aria-label="Document Preview Controls">
      <div className="ui-doc-toolbar__group">
        <Button
          size="sm"
          variant="ghost"
          icon={ChevronLeft}
          disabled={currentPage <= 1}
          onClick={onPrevPage}
          aria-label="Previous Page"
        >
          Prev
        </Button>
        <span className="ui-doc-toolbar__page-info">
          {totalPages > 1
            ? `${isEstimatedPagination ? 'Est. ' : ''}Page ${currentPage} / ${totalPages}`
            : 'Single Page Preview'}
        </span>
        <Button
          size="sm"
          variant="ghost"
          icon={ChevronRight}
          disabled={currentPage >= totalPages}
          onClick={onNextPage}
          aria-label="Next Page"
        >
          Next
        </Button>
      </div>

      <div className="ui-doc-toolbar__group">
        <Button size="sm" variant="ghost" icon={ZoomOut} onClick={onZoomOut} aria-label="Zoom Out" />
        <span className="ui-doc-toolbar__zoom-val">
          {fitMode === 'fit-width' ? 'Fit Width' : fitMode === 'fit-page' ? 'Fit Page' : `${zoom}%`}
        </span>
        <Button size="sm" variant="ghost" icon={ZoomIn} onClick={onZoomIn} aria-label="Zoom In" />
        <Button
          size="sm"
          variant={fitMode === 'fit-width' ? 'primary' : 'outline'}
          onClick={onFitWidth}
        >
          Fit Width
        </Button>
        <Button
          size="sm"
          variant={fitMode === 'fit-page' ? 'primary' : 'outline'}
          onClick={onFitPage}
        >
          Fit Page
        </Button>
        <Button size="sm" variant="ghost" icon={RotateCcw} onClick={onResetZoom} aria-label="Reset Zoom">
          Reset
        </Button>
      </div>

      <div className="ui-doc-toolbar__group">
        {onChangeTemplate && (
          <select
            className="ui-doc-toolbar__select"
            aria-label="Document Template Style"
            value={templateId}
            onChange={(e) => onChangeTemplate(e.target.value)}
          >
            <option value="corporate-blue">Corporate Blue</option>
            <option value="minimal-monochrome">Minimal Monochrome</option>
            <option value="modern-accent">Modern Accent</option>
          </select>
        )}
        {onChangePaperSize && (
          <select
            className="ui-doc-toolbar__select"
            aria-label="Paper Size"
            value={paperSize}
            onChange={(e) => onChangePaperSize(e.target.value)}
          >
            <option value="A4">A4</option>
            <option value="A5">A5</option>
          </select>
        )}
        {onChangeOrientation && (
          <select
            className="ui-doc-toolbar__select"
            aria-label="Page Orientation"
            value={orientation}
            onChange={(e) => onChangeOrientation(e.target.value)}
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        )}
        {onToggleFullScreen && (
          <Button
            size="sm"
            variant="outline"
            icon={isFullScreen ? Minimize2 : Maximize2}
            onClick={onToggleFullScreen}
            aria-label="Toggle Full Screen"
          >
            {isFullScreen ? 'Exit Full Screen' : 'Full Screen'}
          </Button>
        )}
      </div>
    </div>
  );
}

export default DocumentToolbar;
