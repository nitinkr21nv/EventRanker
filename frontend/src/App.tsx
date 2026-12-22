import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { DemoStateProvider } from "./context/DemoStateContext";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Layout } from "./components/Layout";
import { LandingPage } from "./pages/LandingPage";

// Route-level code splitting keeps the initial bundle lean while preserving the 3D landing page.
const DiscoverPage = lazy(() =>
  import("./pages/DiscoverPage").then((m) => ({ default: m.DiscoverPage }))
);
const EventDetailPage = lazy(() =>
  import("./pages/EventDetailPage").then((m) => ({ default: m.EventDetailPage }))
);
const LoginPage = lazy(() =>
  import("./pages/AuthPages").then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import("./pages/AuthPages").then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import("./pages/AuthPages").then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import("./pages/AuthPages").then((m) => ({ default: m.ResetPasswordPage }))
);
const AuthCallbackPage = lazy(() =>
  import("./pages/AuthPages").then((m) => ({ default: m.AuthCallbackPage }))
);
const ProfilePage = lazy(() =>
  import("./pages/ProfilePage").then((m) => ({ default: m.ProfilePage }))
);
const StudentDashboard = lazy(() =>
  import("./pages/StudentDashboard").then((m) => ({ default: m.StudentDashboard }))
);
const CollegeDashboard = lazy(() =>
  import("./pages/CollegeDashboard").then((m) => ({ default: m.CollegeDashboard }))
);
const OrganizerDashboard = lazy(() =>
  import("./pages/OrganizerDashboard").then((m) => ({ default: m.OrganizerDashboard }))
);
const AdminDashboard = lazy(() =>
  import("./pages/AdminDashboard").then((m) => ({ default: m.AdminDashboard }))
);
const NotFoundPage = lazy(() =>
  import("./pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage }))
);

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto flex min-h-[50vh] max-w-6xl items-center justify-center px-6 text-sm text-[var(--ink-muted)]"
    >
      Loading view…
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <DemoStateProvider>
        <BrowserRouter>
          <Layout>
            <AppErrorBoundary>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/discover" element={<DiscoverPage />} />
                  <Route path="/events/:slug" element={<EventDetailPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/auth/callback" element={<AuthCallbackPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route
                    path="/student"
                    element={
                      <ProtectedRoute allowedRoles={["student", "platform_admin"]}>
                        <StudentDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/college"
                    element={
                      <ProtectedRoute allowedRoles={["college_admin", "platform_admin"]}>
                        <CollegeDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/organizer"
                    element={
                      <ProtectedRoute allowedRoles={["organizer", "platform_admin"]}>
                        <OrganizerDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute allowedRoles={["platform_admin"]}>
                        <AdminDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </AppErrorBoundary>
          </Layout>
        </BrowserRouter>
      </DemoStateProvider>
    </AuthProvider>
  );
}
