import { SkeletonScreen } from './components/Skeleton.jsx';
import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home.jsx';
const Pricing = lazy(() => import('./pages/Pricing.jsx'));
import Login from './pages/auth/Login.jsx';
const Register = lazy(() => import('./pages/auth/Register.jsx'));
const PlatformPage = lazy(() => import('./pages/admin/PlatformPage.jsx'));
const BillingPage = lazy(() => import('./pages/billing/BillingPage.jsx'));
const LeavesPage = lazy(() => import('./pages/leaves/LeavesPage.jsx'));
const StudentLeaves = lazy(() => import('./pages/student/StudentLeaves.jsx'));
const ApproveLeave = lazy(() => import('./pages/auth/ApproveLeave.jsx'));
const Terms = lazy(() => import('./pages/site/Terms.jsx'));
const Contact = lazy(() => import('./pages/site/Contact.jsx'));
const PublicEnquiry = lazy(() => import('./pages/site/PublicEnquiry.jsx'));
const EnquiriesPage = lazy(() => import('./pages/enquiries/EnquiriesPage.jsx'));
const AccountPage = lazy(() => import('./pages/AccountPage.jsx'));
const ChangePassword = lazy(() => import('./pages/auth/ChangePassword.jsx'));
import UrlMask from './components/UrlMask.jsx';
import RouteSeo from './seo/useSeo.js';
import Forbidden from './pages/Forbidden.jsx';
import StudentShell from './layouts/StudentShell.jsx';
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard.jsx'));
const StudentRent = lazy(() => import('./pages/student/StudentRent.jsx'));
const StudentComplaints = lazy(() => import('./pages/student/StudentComplaints.jsx'));
const StudentProfile = lazy(() => import('./pages/student/StudentProfile.jsx'));
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage.jsx'));
const PropertiesPage = lazy(() => import('./pages/properties/PropertiesPage.jsx'));
const PropertyDetailPage = lazy(() => import('./pages/properties/PropertyDetailPage.jsx'));
const ResidentsPage = lazy(() => import('./pages/residents/ResidentsPage.jsx'));
const ResidentDetailPage = lazy(() => import('./pages/residents/ResidentDetailPage.jsx'));
const RentPage = lazy(() => import('./pages/rent/RentPage.jsx'));
const RefundsPage = lazy(() => import('./pages/refunds/RefundsPage.jsx'));
const ComplaintsPage = lazy(() => import('./pages/complaints/ComplaintsPage.jsx'));
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage.jsx'));
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage.jsx'));
const ExpensesPage = lazy(() => import('./pages/expenses/ExpensesPage.jsx'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword.jsx'));
const VerifyEmail = lazy(() => import('./pages/auth/VerifyEmail.jsx'));
import AppShell from './layouts/AppShell.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import RequirePermission from './components/RequirePermission.jsx';
import ComingSoon from './components/ComingSoon.jsx';
import { ROLE_HOME } from './lib/roles.js';
import { PERMISSIONS as P } from './lib/permissions.js';

// Owners manage inventory and residents; wardens and maintenance see it read-only unless granted permissions.
const INVENTORY_ROLES = ['superadmin', 'owner', 'warden', 'maintenance'];

const guard = (any, page) => <RequirePermission any={any}>{page}</RequirePermission>;

export default function App() {
  return (
    <>
    <UrlMask />
    <RouteSeo />
    <Suspense fallback={<SkeletonScreen />}>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/enquire/:propertyId" element={<PublicEnquiry />} />
      <Route path="/approve-leave" element={<ApproveLeave />} />
      <Route path="/forbidden" element={<Forbidden />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/change-password" element={<ChangePassword />} />
      </Route>

      {INVENTORY_ROLES.map((role) => (
        <Route key={role} element={<ProtectedRoute roles={[role]} />}>
          <Route element={<AppShell />}>
            <Route path={ROLE_HOME[role]} element={role === 'superadmin' ? <PlatformPage /> : role === 'owner' ? <DashboardPage /> : <PropertiesPage />} />
            {role === 'superadmin' && <Route path={`${ROLE_HOME[role]}/dashboard`} element={<DashboardPage />} />}
            {(role === 'owner' || role === 'superadmin') && <Route path={`${ROLE_HOME[role]}/properties`} element={<PropertiesPage />} />}
            {role === 'owner' && <Route path={`${ROLE_HOME[role]}/billing`} element={<BillingPage />} />}
            {role !== 'maintenance' && <Route path={`${ROLE_HOME[role]}/expenses`} element={guard([P.FINANCES_VIEW], <ExpensesPage />)} />}
            {role !== 'maintenance' && <Route path={`${ROLE_HOME[role]}/reports`} element={guard([P.FINANCES_VIEW, P.REPORTS_VIEW], <ReportsPage />)} />}
            <Route path={`${ROLE_HOME[role]}/properties/:propertyId`} element={<PropertyDetailPage />} />
            {role !== 'maintenance' && <Route path={`${ROLE_HOME[role]}/residents`} element={guard([P.RESIDENTS_VIEW], <ResidentsPage />)} />}
            {role !== 'maintenance' && <Route path={`${ROLE_HOME[role]}/residents/:residentId`} element={guard([P.RESIDENTS_VIEW], <ResidentDetailPage />)} />}
            {(role === 'owner' || role === 'superadmin' || role === 'warden') && <Route path={`${ROLE_HOME[role]}/enquiries`} element={<EnquiriesPage />} />}
            {role !== 'maintenance' && <Route path={`${ROLE_HOME[role]}/leaves`} element={<LeavesPage />} />}
            <Route path={`${ROLE_HOME[role]}/complaints`} element={<ComplaintsPage />} />
            <Route path={`${ROLE_HOME[role]}/profile`} element={<AccountPage />} />
            <Route path={`${ROLE_HOME[role]}/notifications`} element={<NotificationsPage />} />
            {role !== 'maintenance' && <Route path={`${ROLE_HOME[role]}/rent`} element={guard([P.PAYMENTS_VIEW], <RentPage />)} />}
            {role !== 'maintenance' && <Route path={`${ROLE_HOME[role]}/refunds`} element={guard([P.PAYMENTS_VIEW], <RefundsPage />)} />}
          </Route>
        </Route>
      ))}

      <Route element={<ProtectedRoute roles={['security']} />}>
        <Route element={<AppShell />}>
          <Route path={ROLE_HOME.security} element={<LeavesPage gate />} />
          <Route path={`${ROLE_HOME.security}/notifications`} element={<NotificationsPage />} />
          <Route path={`${ROLE_HOME.security}/profile`} element={<AccountPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['student']} />}>
        <Route element={<StudentShell />}>
          <Route path="/student" element={<StudentDashboard />} />
          <Route path="/student/rent" element={<StudentRent />} />
          <Route path="/student/complaints" element={<StudentComplaints />} />
          <Route path="/student/leaves" element={<StudentLeaves />} />
          <Route path="/student/notifications" element={<NotificationsPage />} />
          <Route path="/student/profile" element={<StudentProfile />} />
        </Route>
      </Route>

      <Route path="*" element={<ComingSoon title="Not found" />} />
    </Routes>
    </Suspense>
    </>
  );
}
