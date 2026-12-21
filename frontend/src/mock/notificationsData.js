export const MOCK_NOTIFICATIONS = [
  {
    id: 'notif-1',
    title: 'RO #BHM-26-27/1042 Published',
    message: 'Eenadu Daily confirmed print insertion for Sri Venkateswara Jewellers.',
    time: '12 mins ago',
    type: 'success',
    read: false,
    path: '/billing/release-orders/diary-print',
  },
  {
    id: 'notif-2',
    title: 'Pending Client Bills Alert',
    message: '8 Release Orders in Bhimavaram branch are awaiting client invoicing.',
    time: '1 hour ago',
    type: 'warning',
    read: false,
    path: '/billing/client-bills/print-pending',
  },
  {
    id: 'notif-3',
    title: 'GST Register Updated',
    message: 'Monthly Print Media GST summary is ready for review.',
    time: 'Yesterday',
    type: 'info',
    read: true,
    path: '/accounts/registers/gst-print',
  },
];
