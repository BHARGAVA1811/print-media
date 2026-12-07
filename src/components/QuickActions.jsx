import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  FilePlus2,
  FileSpreadsheet,
  Landmark,
  Newspaper,
  Receipt,
  Tv,
  Users,
  Wallet,
} from 'lucide-react';
import Card from './Card';
import Modal from './Modal';
import './QuickActions.css';

const QUICK_ACTION_ITEMS = [
  {
    id: 'create-print-order',
    title: 'Create Print Order',
    description: 'New Print Media order form',
    icon: FilePlus2,
    path: '/billing/order-forms/print/create',
  },
  {
    id: 'create-elec-order',
    title: 'Create Electronic Order',
    description: 'New Electronic Media order form',
    icon: Tv,
    path: '/billing/order-forms/electronic/create',
  },
  {
    id: 'create-print-ro',
    title: 'Create Print Release Order',
    description: 'Issue Print RO to publisher',
    icon: Newspaper,
    path: '/billing/release-orders/print/create',
  },
  {
    id: 'create-elec-ro',
    title: 'Create Electronic Release Order',
    description: 'Issue Electronic RO to channel',
    icon: FileSpreadsheet,
    path: '/billing/release-orders/electronic/create',
  },
  {
    id: 'create-client-bill',
    title: 'Create Client Bill',
    description: 'Print or Electronic client GST bill',
    icon: Receipt,
    choices: [
      { label: 'Client Bill – Print Media', desc: 'Invoice published print ads', path: '/billing/client-bills/print/create' },
      { label: 'Client Bill – Electronic Media', desc: 'Invoice telecast electronic spots', path: '/billing/client-bills/electronic/create' },
      { label: 'View Pending Client Bills (Print)', desc: 'Published unbilled Print RO entries', path: '/billing/client-bills/print-pending' },
      { label: 'View Pending Client Bills (Electronic)', desc: 'Telecast unbilled Electronic RO entries', path: '/billing/client-bills/electronic-pending' },
    ],
  },
  {
    id: 'create-pub-bill',
    title: 'Record Supplier Bill',
    description: 'Print Publisher or Channel vendor bill',
    icon: Building2,
    choices: [
      { label: 'Record Publisher Bill (Print Media)', desc: 'Log newspaper/magazine vendor bill', path: '/billing/publisher-bills/print/create' },
      { label: 'Record Channel Bill (Electronic Media)', desc: 'Log TV/broadcast media company bill', path: '/billing/publisher-bills/channel/create' },
      { label: 'Publisher Bills Pending (Print)', desc: 'Published ROs awaiting vendor bill', path: '/billing/publisher-bills/print-pending' },
      { label: 'Channel Bills Pending (Electronic)', desc: 'Telecast ROs awaiting channel bill', path: '/billing/publisher-bills/channel-pending' },
    ],
  },
  {
    id: 'record-cash-receipt',
    title: 'Record Cash Receipt',
    description: 'Post client receipt voucher',
    icon: Wallet,
    path: '/accounts/vouchers/cash-receipts',
  },
  {
    id: 'record-bank-payment',
    title: 'Record Bank Payment',
    description: 'Post supplier payment voucher',
    icon: Landmark,
    path: '/accounts/vouchers/bank-payments',
  },
  {
    id: 'recovery-actions',
    title: 'Recovery & Collections',
    description: 'Receivables dashboard, ageing & follow-ups',
    icon: Wallet,
    choices: [
      { label: 'View Recovery Dashboard', desc: 'Receivables KPIs, ageing & trends', path: '/billing/recovery' },
      { label: 'View Outstanding Statement', desc: 'Original Branch & As On Date statement', path: '/billing/recovery/outstanding-statement' },
      { label: 'Add Collection Follow-up', desc: 'Schedule payment calls & commitments', path: '/billing/recovery/follow-ups' },
      { label: 'View Overdue Invoices', desc: 'Invoice Ageing Report by overdue buckets', path: '/billing/recovery/ageing-report' },
    ],
  },
  {
    id: 'payroll-actions',
    title: 'Payroll, Attendance & Leave',
    description: 'Employees, daily muster, leave & holidays',
    icon: Users,
    choices: [
      { label: 'Payroll & HR Dashboard', desc: 'Workforce roster, attendance & approvals', path: '/payroll' },
      { label: 'Mark Daily Attendance', desc: 'Daily attendance register & punch entry', path: '/payroll/attendance/daily' },
      { label: 'Apply for Leave', desc: 'Submit employee leave creation form', path: '/payroll/leave/apply' },
      { label: 'Leave Approval Queue', desc: 'Approve or reject pending leave requests', path: '/payroll/leave/approvals' },
    ],
  },
];

export function QuickActions() {
  const navigate = useNavigate();
  const [choiceModalAction, setChoiceModalAction] = useState(null);

  const handleActionClick = (action) => {
    if (action.choices) {
      setChoiceModalAction(action);
      return;
    }
    navigate(action.path);
  };

  return (
    <>
      <Card
        title="Quick Actions"
        subtitle="Direct shortcuts to core media billing and voucher workflows (Phase 4+ forms)"
        className="ui-quick-actions"
      >
        <div className="ui-quick-actions__grid">
          {QUICK_ACTION_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className="ui-quick-actions__btn"
                onClick={() => handleActionClick(item)}
              >
                <span className="ui-quick-actions__icon">
                  <Icon size={18} />
                </span>
                <span className="ui-quick-actions__text">
                  <strong>{item.title}</strong>
                  <span>{item.description}</span>
                </span>
                <ArrowRight size={14} className="ui-quick-actions__arrow" />
              </button>
            );
          })}
        </div>
      </Card>

      <Modal
        isOpen={Boolean(choiceModalAction)}
        onClose={() => setChoiceModalAction(null)}
        title={choiceModalAction?.title || 'Choose Media Type'}
        subtitle="Select Print Media or Electronic Media screen"
        size="sm"
      >
        <div className="ui-quick-actions__choices">
          {choiceModalAction?.choices?.map((ch) => (
            <button
              key={ch.path}
              type="button"
              className="ui-quick-actions__choice-btn"
              onClick={() => {
                setChoiceModalAction(null);
                navigate(ch.path);
              }}
            >
              <div>
                <strong>{ch.label}</strong>
                <span>{ch.desc}</span>
              </div>
              <ArrowRight size={16} />
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}

export default QuickActions;
