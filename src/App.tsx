import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import ProtectedRoute from "@/components/ProtectedRoute";
import Home from "./pages/Home";
import Auth from "./pages/Auth";
import ProfileSetup from "./pages/ProfileSetup";
import CreateMeetup from "./pages/CreateMeetup";
import MeetupDetails from "./pages/MeetupDetails";
import Chat from "./pages/Chat";
import ChatsList from "./pages/ChatsList";
import Profile from "./pages/Profile";
import ReportUser from "./pages/ReportUser";
import MapPage from "./pages/MapPage";
import Friends from "./pages/Friends";
import EditProfile from "./pages/EditProfile";
import NotFound from "./pages/NotFound";
import AdminLayout from "./pages/admin/Layout";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminUsers from "./pages/admin/Users";
import AdminMeetups from "./pages/admin/Meetups";
import AdminReports from "./pages/admin/Reports";
import AdminPins from "./pages/admin/Pins";
import AdminMessages from "./pages/admin/Messages";
import AdminActivities from "./pages/admin/Activities";
import AdminRoles from "./pages/admin/Roles";
import AdminAnalytics from "./pages/admin/Analytics";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/profile-setup" element={
              <ProtectedRoute><ProfileSetup /></ProtectedRoute>
            } />
            <Route path="/" element={
              <ProtectedRoute><Home /></ProtectedRoute>
            } />
            <Route path="/map" element={
              <ProtectedRoute><MapPage /></ProtectedRoute>
            } />
            <Route path="/friends" element={
              <ProtectedRoute><Friends /></ProtectedRoute>
            } />
            <Route path="/create" element={
              <ProtectedRoute><CreateMeetup /></ProtectedRoute>
            } />
            <Route path="/meetup/:id" element={
              <ProtectedRoute><MeetupDetails /></ProtectedRoute>
            } />
            <Route path="/chat/:meetupId" element={
              <ProtectedRoute><Chat /></ProtectedRoute>
            } />
            <Route path="/chats" element={
              <ProtectedRoute><ChatsList /></ProtectedRoute>
            } />
            <Route path="/profile" element={
              <ProtectedRoute><Profile /></ProtectedRoute>
            } />
            <Route path="/profile/:userId" element={
              <ProtectedRoute><Profile /></ProtectedRoute>
            } />
            <Route path="/profile/edit" element={
              <ProtectedRoute><EditProfile /></ProtectedRoute>
            } />
            <Route path="/report/:userId" element={
              <ProtectedRoute><ReportUser /></ProtectedRoute>
            } />

            {/* Admin nested routes */}
            <Route path="/admin" element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
              <Route index element={<AdminDashboard />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="meetups" element={<AdminMeetups />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="pins" element={<AdminPins />} />
              <Route path="messages" element={<AdminMessages />} />
              <Route path="activities" element={<AdminActivities />} />
              <Route path="roles" element={<AdminRoles />} />
              <Route path="analytics" element={<AdminAnalytics />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
