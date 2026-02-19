import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import AppLayout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import Suppliers from './pages/Suppliers';
import Categories from './pages/Categories';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import ReceptionAudit from './pages/ReceptionAudit';
import Receptions from './pages/Receptions';
import QuickPrint from './pages/QuickPrint';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-10 text-red-600">
          <h1 className="text-2xl font-bold">Algo salió mal.</h1>
          <pre className="mt-4 bg-gray-100 p-4 rounded border border-red-200">
            {this.state.error && this.state.error.toString()}
          </pre>
        </div>
      );
    }

    return this.props.children;
  }
}

const Placeholder = ({ title }) => (
  <div className="p-4">
    <h1 className="text-2xl font-bold mb-4">{title}</h1>
    <p>Módulo en construcción.</p>
  </div>
);

const App = () => {
  return (
    <ConfigProvider
      theme={{
        token: {
          fontFamily: "'Inter', sans-serif",
          colorPrimary: '#4f46e5', // Indigo-600
          borderRadius: 8,
          colorBgLayout: '#f3f4f6', // Slate-100
          colorTextBase: '#1f2937', // Gray-800
        },
        components: {
          Button: {
            borderRadius: 6,
            controlHeight: 38,
            boxShadow: 'none',
          },
          Input: {
            controlHeight: 40,
            borderRadius: 8,
            colorBgContainer: 'rgba(255, 255, 255, 0.6)', // Slight translucency
          },
          Select: {
            controlHeight: 40,
            borderRadius: 8,
            colorBgContainer: 'rgba(255, 255, 255, 0.6)',
          },
          Table: {
            borderRadiusLG: 12,
            headerBg: '#f9fafb',
            rowHoverBg: '#f1f5f9',
          },
          Card: {
            borderRadiusLG: 16,
          },
          Modal: {
            borderRadiusLG: 16,
          }
        }
      }}
    >
      <BrowserRouter>
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="suppliers" element={<Suppliers />} />
              <Route path="categories" element={<Categories />} />
              <Route path="sales" element={<Placeholder title="Ventas" />} />
              <Route path="check" element={<Receptions />} />
              <Route path="check/:receptionId" element={<ReceptionAudit />} />
              <Route path="import" element={<Orders />} />
              <Route path="import/:orderId" element={<OrderDetail />} />
              <Route path="print" element={<QuickPrint />} />
            </Route>
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </ConfigProvider>
  );
};

export default App;
