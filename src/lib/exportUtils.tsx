import React, { useState } from 'react';
import { FileText, FileSpreadsheet, Loader2 } from 'lucide-react';
import { cn } from './utils';

export const exportToPdf = async (title: string, headers: string[], data: any[][]) => {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text(title, 14, 22);

  autoTable(doc, {
    startY: 30,
    head: [headers],
    body: data,
    theme: 'grid',
    headStyles: { fillColor: [20, 69, 47] },
  });

  doc.save(`${title.replace(/\s+/g, '_').toLowerCase()}.pdf`);
};

export const exportToExcel = async (title: string, headers: string[], data: any[][]) => {
  const XLSX = await import('xlsx');
  const wsData = [headers, ...data];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, `${title.replace(/\s+/g, '_').toLowerCase()}.xlsx`);
};

interface ExportButtonsProps {
  onExportPdf?: () => void | Promise<void>;
  onExportExcel?: () => void | Promise<void>;
  compact?: boolean;
  className?: string;
}

export function ExportButtons({
  onExportPdf,
  onExportExcel,
  compact = false,
  className,
}: ExportButtonsProps) {
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const handlePdf = async () => {
    if (isExportingPdf || !onExportPdf) return;
    try {
      setIsExportingPdf(true);
      await onExportPdf();
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExcel = async () => {
    if (isExportingExcel || !onExportExcel) return;
    try {
      setIsExportingExcel(true);
      await onExportExcel();
    } finally {
      setIsExportingExcel(false);
    }
  };

  return (
    <div className={cn('flex items-center gap-3', compact ? 'w-auto' : 'w-full', className)}>
      <button
        type="button"
        onClick={handlePdf}
        disabled={isExportingPdf}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-full font-bold transition-transform active:scale-[0.98] disabled:opacity-60 cursor-pointer whitespace-nowrap',
          'bg-forest text-white shadow-bento-cta',
          compact ? 'min-h-[44px] px-4 text-[13px]' : 'flex-1 min-h-[52px] px-5 text-[14px]'
        )}
      >
        {isExportingPdf ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} strokeWidth={2.3} />}
        <span>{isExportingPdf ? 'Exporting...' : 'Export PDF'}</span>
      </button>
      <button
        type="button"
        onClick={handleExcel}
        disabled={isExportingExcel}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-full font-bold transition-transform active:scale-[0.98] disabled:opacity-60 cursor-pointer whitespace-nowrap',
          'bg-surface text-ink border border-line',
          compact ? 'min-h-[44px] px-4 text-[13px]' : 'flex-1 min-h-[52px] px-5 text-[14px]'
        )}
      >
        {isExportingExcel ? (
          <Loader2 size={16} className="animate-spin" />
        ) : (
          <FileSpreadsheet size={16} strokeWidth={2.3} />
        )}
        <span>{isExportingExcel ? 'Exporting...' : 'Export Excel'}</span>
      </button>
    </div>
  );
}
