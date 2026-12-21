import './LeaveBalanceCards.css';

export function LeaveBalanceCards({ balances = [], loading = false }) {
  if (loading) {
    return <div className="ui-pay-leave-cards-empty">Calculating live leave ledger...</div>;
  }

  if (!balances.length) {
    return (
      <div className="ui-pay-leave-cards-empty">
        Select an employee to view live leave entitlements and remaining balances.
      </div>
    );
  }

  return (
    <div className="ui-pay-leave-cards">
      {balances.map((item) => (
        <div key={item.leaveTypeCode} className="ui-pay-leave-card">
          <div className="ui-pay-leave-card__header">
            <span className="ui-pay-leave-card__code">{item.leaveTypeCode}</span>
            <span className="ui-pay-leave-card__name">{item.leaveTypeName}</span>
          </div>
          <div className="ui-pay-leave-card__avail">
            <strong>{item.availableBalance}</strong>
            <span>Available Days</span>
          </div>
          <div className="ui-pay-leave-card__metrics">
            <span>Credits: {item.totalCredits}</span>
            <span>Taken: {item.approvedTaken}</span>
            <span>Pending: {item.pendingRequestedDays}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default LeaveBalanceCards;
