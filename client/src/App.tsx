import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { Loader2 } from "lucide-react";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import DashboardPage from "@/pages/dashboard";
import PortfoliosPage from "@/pages/portfolios";
import PortfolioDetailPage from "@/pages/portfolio-detail";
import InitiativeDetailPage from "@/pages/initiative-detail";
import EvaluationsPage from "@/pages/evaluations";
import EvaluationDetailPage from "@/pages/evaluation-detail";
import PreferencesPage from "@/pages/preferences";
import AdminUsersPage from "@/pages/admin-users";
import SettingsTemplatesPage from "@/pages/settings-templates";
import MeetingsPage from "@/pages/meetings";
import MeetingEvaluatePage from "@/pages/meeting-evaluate";
import MeetingNewPage from "@/pages/meeting-new";
import MeetingDetailPage from "@/pages/meeting-detail";
import MeetingTemplatesPage from "@/pages/meeting-templates";
import MeetingTranscriptPage from "@/pages/meeting-transcript";
import EngagementsPage from "@/pages/engagements";
import EngagementDetailPage from "@/pages/engagement-detail";

function ProtectedRoutes() {
  return (
    <Switch>
      <Route path="/" component={DashboardPage} />
      <Route path="/portfolios" component={PortfoliosPage} />
      <Route path="/portfolios/:id" component={PortfolioDetailPage} />
      <Route path="/initiatives/:id" component={InitiativeDetailPage} />
      <Route path="/evaluations" component={EvaluationsPage} />
      <Route path="/evaluations/:id" component={EvaluationDetailPage} />
      <Route path="/meetings" component={MeetingsPage} />
      <Route path="/meetings/evaluate" component={MeetingEvaluatePage} />
      <Route path="/meetings/new" component={MeetingNewPage} />
      <Route path="/meetings/templates" component={MeetingTemplatesPage} />
      <Route path="/meetings/:id" component={MeetingDetailPage} />
      <Route path="/meetings/:id/transcript" component={MeetingTranscriptPage} />
      <Route path="/engagements" component={EngagementsPage} />
      <Route path="/engagements/:id" component={EngagementDetailPage} />
      <Route path="/me/preferences" component={PreferencesPage} />
      <Route path="/admin/users" component={AdminUsersPage} />
      <Route path="/settings/templates" component={SettingsTemplatesPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AuthenticatedApp() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3.5rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 overflow-hidden">
          <header className="flex items-center gap-2 p-2 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-10">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
          </header>
          <main className="flex-1 overflow-auto">
            <ProtectedRoutes />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <AuthProvider>
            <AuthenticatedApp />
          </AuthProvider>
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
