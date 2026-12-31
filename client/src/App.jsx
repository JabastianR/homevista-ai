import { Route, Routes, Navigate } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ProtectedRoute from './routes/ProtectedRoute';
import Landing from './pages/Landing';
import About from './pages/About';
import Builders from './pages/Builders';
import Login from './pages/Login';
import Register from './pages/Register';
import DashboardRouter from './pages/DashboardRouter';
import CustomerStudio from './pages/CustomerStudio';
import MyDesigns from './pages/MyDesigns';
import CustomerRequests from './pages/CustomerRequests';
import CustomerReports from './pages/CustomerReports';
import BuilderDashboard from './pages/BuilderDashboard';
import AdminDashboard from './pages/AdminDashboard';

export default function App() {
  return <>
    <Navbar />
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/about" element={<About />} />
      <Route path="/builders" element={<Builders />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedRoute />}><Route path="/dashboard" element={<DashboardRouter />} /></Route>
      <Route element={<ProtectedRoute roles={['customer']} />}>
        <Route path="/studio" element={<CustomerStudio />} />
        <Route path="/my-designs" element={<MyDesigns />} />
        <Route path="/requests" element={<CustomerRequests />} />
        <Route path="/reports" element={<CustomerReports />} />
      </Route>
      <Route element={<ProtectedRoute roles={['builder']} />}><Route path="/builder" element={<BuilderDashboard />} /></Route>
      <Route element={<ProtectedRoute roles={['admin']} />}><Route path="/admin" element={<AdminDashboard />} /></Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
    <Footer />
  </>;
}
