import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, CalendarCheck2, CheckSquare, Plus, Settings, Star } from 'lucide-react';
import { Breadcrumbs, Button, Card } from '../../../components';
import { LeaveApplicationTable, LeaveBalanceCards, PayrollSummaryCards } from '../../../components/payroll';
import { leaveService } from '../../../services/leaveService';
import { leaveBalanceService } from '../../../services/leaveBalanceService';
import { holidayCalendarService } from '../../../services/holidayCalendarService';
import { optionalHolidayService } from '../../../services/optionalHolidayService';
import { useCompany } from '../../../hooks/useCompany';
import { useApp } from '../../../hooks/useApp';
import { useToast } from '../../../hooks/useToast';
import './LeaveManagementDashboard.css';

export function LeaveManagementDashboard() {
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { isFavorite, toggleFavorite } = useApp();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [applications, setApplications] = useState([]);
  const [ohApplications, setOhApplications] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [sampleBalances, setSampleBalances] = useState([]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      leaveService.getLeaveApplications({ companyId }),
      optionalHolidayService.getOptionalHolidayApplications({ companyId }),
      holidayCalendarService.getHolidayCalendar({ companyId, year: new Date().getFullYear() }),
    ])
      .then(async ([apps, ohApps, hols]) => {
        if (!active) return;
        setApplications(apps);
        setOhApplications(ohApps);
        setHolidays(hols);
        const targetEmpId = apps[0]?.employeeId || 'EXC-01';
        const bal = await leaveBalanceService.getLeaveBalanceReport({
          companyId,
          employeeId: targetEmpId,
        });
        if (active) setSampleBalances(bal);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, addToast]);

  const pendingLeaveCount = applications.filter((a) => a.status === 'Pending Approval').length;
  const approvedLeaveCount = applications.filter((a) => a.status === 'Approved').length;
  const pendingOhCount = ohApplications.filter((a) => a.status === 'Pending Approval').length;
  const favorited = isFavorite('/payroll/leave');

  return (
    <div className="screen-pay-leave-hub">
      <Breadcrumbs items={[{ label: 'Payroll', to: '/payroll' }, { label: 'Leave Management' }]} />

      <div className="screen-pay-leave-hub__header">
        <div>
          <h1>Leave &amp; Holiday Management Hub</h1>
          <p>
            Manage leave applications, optional holidays, approval queues, ledger balances, and
            company leave policies.
          </p>
        </div>
        <div className="screen-pay-leave-hub__actions">
          <Button
            variant="outline"
            icon={Star}
            onClick={() =>
              toggleFavorite({
                path: '/payroll/leave',
                label: 'Leave Management',
                module: 'Payroll',
              })
            }
          >
            {favorited ? 'Favorited' : 'Add To Favorites'}
          </Button>
          <Button variant="outline" icon={CheckSquare} onClick={() => navigate('/payroll/leave/approvals')}>
            Leave Approval Queue
          </Button>
          <Button variant="primary" icon={Plus} onClick={() => navigate('/payroll/leave/apply')}>
            Apply for Leave
          </Button>
        </div>
      </div>

      <PayrollSummaryCards
        columns={4}
        cards={[
          {
            key: 'pending-leave',
            label: 'Pending Leave Approvals',
            value: pendingLeaveCount,
            subtext: 'Requires manager/HR review',
            icon: 'pending',
            tone: 'warning',
          },
          {
            key: 'approved-leave',
            label: 'Approved Leaves',
            value: approvedLeaveCount,
            subtext: `${applications.length} total applications`,
            icon: 'present',
            tone: 'success',
          },
          {
            key: 'pending-oh',
            label: 'Optional Holiday Queue',
            value: pendingOhCount,
            subtext: `${ohApplications.length} optional holiday requests`,
            icon: 'holiday',
            tone: 'info',
          },
          {
            key: 'holidays',
            label: 'Active Holidays',
            value: holidays.filter((h) => h.active).length,
            subtext: 'Mandatory + Optional calendar dates',
            icon: 'holiday',
            tone: 'neutral',
          },
        ]}
      />

      <div className="screen-pay-leave-hub__shortcuts">
        <Button variant="secondary" icon={CalendarCheck2} onClick={() => navigate('/payroll/leave/applications')}>
          All Leave Applications
        </Button>
        <Button variant="secondary" icon={Calendar} onClick={() => navigate('/payroll/leave/balances')}>
          Leave Balance Report
        </Button>
        <Button variant="secondary" icon={Settings} onClick={() => navigate('/payroll/leave/policies')}>
          Leave Policies
        </Button>
        <Button variant="secondary" icon={CalendarCheck2} onClick={() => navigate('/payroll/optional-holidays/apply')}>
          Optional Holiday App
        </Button>
        <Button variant="secondary" icon={CheckSquare} onClick={() => navigate('/payroll/optional-holidays/approvals')}>
          Optional Holiday Approvals
        </Button>
        <Button variant="secondary" icon={Calendar} onClick={() => navigate('/payroll/holidays')}>
          Holiday Calendar
        </Button>
      </div>

      <Card title="Sample Employee Leave Balances" subtitle="Live ledger preview">
        <LeaveBalanceCards balances={sampleBalances} />
      </Card>

      <Card
        title="Recent Leave Applications"
        subtitle="Latest submitted, approved, and pending requests"
        headerActions={
          <Button size="sm" variant="outline" onClick={() => navigate('/payroll/leave/applications')}>
            View All
          </Button>
        }
      >
        <LeaveApplicationTable
          applications={applications.slice(0, 6)}
          onInspect={() => navigate('/payroll/leave/approvals')}
        />
      </Card>
    </div>
  );
}

export default LeaveManagementDashboard;
