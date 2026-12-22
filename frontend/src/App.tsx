import { BrowserRouter, Route, Routes } from "react-router-dom";
import { DemoStateProvider } from "./context/DemoStateContext";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import { Layout } from "./components/Layout";
import { LandingPage } from "./pages/LandingPage";
import { DiscoverPage } from "./pages/DiscoverPage";
import { EventDetailPage } from "./pages/EventDetailPage";
import { LoginPage, RegisterPage } from "./pages/AuthPages";
import { StudentDashboard } from "./pages/StudentDashboard";
import { CollegeDashboard } from "./pages/CollegeDashboard";
import { AdminDashboard } from "./pages/AdminDashboard";
import { NotFoundPage } from "./pages/NotFoundPage";

export default function App() {
  return (
    <DemoStateProvider>
      <BrowserRouter>
        <Layout>
          <AppErrorBoundary>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/events/:slug" element={<EventDetailPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/student" element={<StudentDashboard />} />
              <Route path="/college" element={<CollegeDashboard />} />
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AppErrorBoundary>
        </Layout>
      </BrowserRouter>
    </DemoStateProvider>
  );
}
