import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Download, Edit3, Eye, Printer, RotateCcw } from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  InputField,
  Modal,
} from '../../../components';
import {
  AccountingActivityTimeline,
  AccountingEntryPreview,
  VoucherDocument,
  VoucherStatusBadge,
} from '../../../components/accounts';
import { voucherService } from '../../../services/voucherService';
import { documentService } from '../../../services/documents/documentService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './VoucherDetails.css';

export function VoucherDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [voucher, setVoucher] = useState(null);
  const [loadedId, setLoadedId] = useState('');
  const [confirmPost, setConfirmPost] = useState(false);
  const [reverseOpen, setReverseOpen] = useState(false);
  const [reverseReason, setReverseReason] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!companyId || !id) return undefined;
    let active = true;
    voucherService.getVoucherById(id, companyId).then((res) => {
      if (!active) return;
      setVoucher(res);
      setLoadedId(id);
    });
    return () => {
      active = false;
    };
  }, [companyId, id, refreshTick]);

  const handlePost = async () => {
    try {
      const posted = await voucherService.postVoucher(voucher.id);
      addToast({ title: 'Voucher Posted', message: posted.voucherNumber, type: 'success' });
      setConfirmPost(false);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Post Error', message: err.message, type: 'error' });
    }
  };

  const handleReverse = async (e) => {
    e.preventDefault();
    try {
      await voucherService.reverseVoucher(voucher.id, { reason: reverseReason });
      addToast({ title: 'Voucher Reversed', message: voucher.voucherNumber, type: 'success' });
      setReverseOpen(false);
      setReverseReason('');
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Reversal Failed', message: err.message, type: 'error' });
    }
  };

  if (loadedId === id && !voucher) {
    return (
      <EmptyState
        title="Voucher Not Found"
        actionLabel="Back to Vouchers"
        onAction={() => navigate('/accounts/vouchers/all')}
      />
    );
  }

  const getEditPath = (v) => {
    if (!v) return '/accounts/vouchers/all';
    if (v.voucherType === 'Cash Receipt') return `/accounts/vouchers/cash-receipts/${v.id}/edit`;
    if (v.voucherType === 'Bank Deposit') return `/accounts/vouchers/bank-deposits/${v.id}/edit`;
    if (v.voucherType === 'Cash Payment') return `/accounts/vouchers/cash-payments/${v.id}/edit`;
    return `/accounts/vouchers/bank-payments/${v.id}/edit`;
  };

  return (
    <div className="screen-acc-vdet">
      <div className="screen-acc-vdet__no-print">
        <Breadcrumbs
          items={[
            { label: 'Accounts', to: '/accounts' },
            { label: 'Vouchers', to: '/accounts/vouchers/all' },
            { label: voucher?.voucherNumber || id },
          ]}
        />

        <div className="screen-acc-vdet__topbar">
          <div className="screen-acc-vdet__left">
            <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/accounts/vouchers/all')}>
              Back to List
            </Button>
            {voucher && <VoucherStatusBadge status={voucher.status} />}
          </div>
          {voucher && (
            <div className="screen-acc-vdet__actions">
              {voucher.status === 'Draft' && (
                <>
                  <Button variant="outline" icon={Edit3} onClick={() => navigate(getEditPath(voucher))}>
                    Edit Draft
                  </Button>
                  <Button variant="primary" icon={CheckCircle2} onClick={() => setConfirmPost(true)}>
                    Post Voucher
                  </Button>
                </>
              )}
              {voucher.status === 'Posted' && (
                <Button variant="danger" icon={RotateCcw} onClick={() => setReverseOpen(true)}>
                  Reverse Voucher
                </Button>
              )}
              <Button
                variant="outline"
                icon={Eye}
                onClick={() => {
                  const typeSlug =
                    voucher.voucherType === 'Bank Deposit'
                      ? 'bank-deposit'
                      : voucher.voucherType === 'Cash Payment'
                        ? 'cash-payment'
                        : voucher.voucherType === 'Bank Payment'
                          ? 'bank-payment'
                          : 'cash-receipt';
                  navigate(`/documents/${typeSlug}/${voucher.id}`);
                }}
              >
                Document Viewer
              </Button>
              <Button variant="outline" icon={Printer} onClick={() => documentService.printDocument()}>
                Print
              </Button>
              <Button variant="primary" icon={Download} onClick={() => voucherService.downloadVoucherPdf(voucher, selectedCompany)}>
                Download PDF
              </Button>
            </div>
          )}
        </div>
      </div>

      <VoucherDocument voucher={voucher} company={selectedCompany} />

      {voucher && (
        <div className="screen-acc-vdet__no-print screen-acc-vdet__panels">
          <Card title="Double-Entry Journal Entries" subtitle="Canonical ledger lines linked to this voucher">
            <AccountingEntryPreview
              preview={
                voucher.journalEntries?.length > 0
                  ? { valid: true, lines: voucher.journalEntries }
                  : { valid: false, error: 'Draft vouchers have not yet created posted journal entries.' }
              }
            />
          </Card>

          <Card title="Voucher Audit &amp; Activity History">
            <AccountingActivityTimeline items={voucher.activities || []} />
          </Card>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmPost}
        title="Post Draft Voucher?"
        message="Posting records balanced accounting journal entries and updates cash/bank & invoice balances."
        confirmLabel="Confirm Post"
        onConfirm={handlePost}
        onCancel={() => setConfirmPost(false)}
      />

      <Modal isOpen={reverseOpen} onClose={() => setReverseOpen(false)} title="Reverse Posted Voucher">
        <form className="screen-acc-vdet__rev-form" onSubmit={handleReverse}>
          <InputField
            label="Reversal Reason"
            required
            multiline
            rows={3}
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
            placeholder="Reason for creating reversing journal entries..."
          />
          <div className="screen-acc-vdet__rev-btns">
            <Button variant="outline" onClick={() => setReverseOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger">Confirm Reversal</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default VoucherDetails;
