import { ToastProvider } from "@/components/ui/toast";
import { SettingsPage } from "@/pages/settings";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Outlet,
  useLocation,
} from "react-router-dom";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Shell } from "@/layouts/shell";
import { Landing } from "@/pages/landing";
import { Auth } from "@/pages/auth";
import { Analytics } from "@/pages/analytics";
import { Dashboard } from "@/pages/dashboard";
import { Placeholder } from "@/pages/placeholder";
import { AuthProvider, Protected, useAuth } from "@/contexts/auth";
import { Profile } from "@/pages/profile";
import { Documents } from "@/pages/documents";
const DocumentReader = lazy(() =>
  import("@/pages/document-reader").then((m) => ({
    default: m.DocumentReader,
  })),
);
import { CreateQuiz } from "@/pages/create";
import { QuizLibrary, QuizViewer } from "@/pages/quizzes";
import { TakeQuiz, Results, History } from "@/pages/attempts";
import "./index.css";
const authPaths = new Set([
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
]);
function ScrollReset() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);
  useEffect(() => {
    if (
      !authPaths.has(pathname) &&
      !(pathname === "/" && authPaths.has(previous.current))
    )
      window.scrollTo({ top: 0, behavior: "auto" });
    previous.current = pathname;
  }, [pathname]);
  return null;
}
function PublicLayout() {
  return (
    <>
      <Landing />
      <Outlet />
    </>
  );
}
function QueryScope({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 0,
            gcTime: 5 * 60 * 1000,
            retry: 1,
            refetchOnWindowFocus: true,
          },
          mutations: { retry: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
function SessionQueries({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  return (
    <QueryScope key={session?.user.id ?? "anonymous"}>{children}</QueryScope>
  );
}
function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <SessionQueries>
            <ConfirmProvider>
              <ScrollReset />
              <Routes>
                <Route element={<PublicLayout />}>
                  <Route index element={null} />
                  <Route
                    path="login"
                    element={<Auth key="login" mode="login" />}
                  />
                  <Route
                    path="signup"
                    element={<Auth key="signup" mode="signup" />}
                  />
                  <Route
                    path="forgot-password"
                    element={<Auth key="forgot" mode="forgot" />}
                  />
                  <Route
                    path="reset-password"
                    element={<Auth key="reset" mode="reset" />}
                  />
                </Route>
                <Route element={<Protected />}>
                  <Route element={<Shell />}>
                    <Route path="dashboard" element={<Dashboard />} />
                    <Route path="create" element={<CreateQuiz />} />
                    <Route path="documents" element={<Documents />} />
                    <Route
                      path="documents/:id"
                      element={
                        <Suspense
                          fallback={
                            <LoadingSkeleton
                              label="Loading reader…"
                              variant="reader"
                            />
                          }
                        >
                          <DocumentReader />
                        </Suspense>
                      }
                    />
                    <Route path="quizzes" element={<QuizLibrary />} />
                    <Route path="quizzes/:id" element={<QuizViewer />} />
                    <Route path="attempts/:id" element={<TakeQuiz />} />
                    <Route path="results/:id" element={<Results />} />
                    <Route path="history" element={<History />} />
                    <Route path="analytics" element={<Analytics />} />
                    <Route path="settings" element={<SettingsPage />} />
                    <Route path="profile" element={<Profile />} />
                    <Route
                      path="*"
                      element={
                        <Placeholder
                          title="Page not found"
                          description="This address does not exist."
                        />
                      }
                    />
                  </Route>
                </Route>
              </Routes>
            </ConfirmProvider>
          </SessionQueries>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
