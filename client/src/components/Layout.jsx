import React from 'react';
import { Layout as AntLayout } from 'antd';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';

const { Sider, Content } = AntLayout;

const AppLayout = () => {
    const navigate = useNavigate();
    const location = useLocation();

    // Heartbeat Logic (Keep-Alive)
    React.useEffect(() => {
        const heartbeatInterval = setInterval(() => {
            fetch('http://localhost:3001/api/heartbeat', { method: 'POST' }).catch(() => { });
        }, 2000);

        return () => clearInterval(heartbeatInterval);
    }, []);

    const SectionHeader = ({ title }) => (
        <div className="px-6 py-4">
            <h3 className="text-purple-600 font-bold text-sm tracking-wider" style={{ color: '#5b21b6' }}>{title}</h3>
        </div>
    );

    const CustomLink = ({ to, label }) => {
        const isActive = location.pathname.includes(to);
        return (
            <div
                className={`px-4 py-3 cursor-pointer transition-all duration-200 rounded-xl flex items-center font-bold text-sm tracking-wide ${isActive
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                    : 'text-gray-500 hover:bg-white/60 hover:text-indigo-600'}`}
                onClick={() => navigate(to)}
            >
                {label}
            </div>
        );
    };

    const OpLink = ({ to, label }) => {
        const isActive = location.pathname.includes(to);
        return (
            <div
                className={`px-4 py-3 cursor-pointer transition-all duration-200 rounded-xl flex items-center font-bold text-sm tracking-wide ${isActive
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-400 hover:bg-white/60 hover:text-gray-600'}`}
                onClick={() => navigate(to)}
            >
                {label}
            </div>
        );
    };

    return (
        <AntLayout style={{ minHeight: '100vh', background: 'transparent' }}>
            {/* Background Gradient */}
            <div className="fixed inset-0 -z-10 bg-gradient-to-br from-indigo-50 via-slate-50 to-white" />

            <Sider
                width={260}
                className="glass-sidebar h-screen sticky top-0"
                style={{ background: 'transparent', borderRight: '1px solid rgba(255,255,255,0.5)' }}
            >
                <div className="h-4"></div>
                <div className="px-6 mb-4">
                    <h2 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">
                        De:Moo <span className="text-xs text-gray-400 font-mono ml-1">v3.5</span>
                    </h2>
                </div>
                {/* <SectionHeader title="De:moo" /> Removed old header */}

                <div className="flex flex-col gap-1 px-3">
                    <CustomLink to="/inventory" label="PRODUCTOS" />
                    <CustomLink to="/suppliers" label="PROVEEDORES" />
                    <CustomLink to="/categories" label="CATEGORIAS" />
                </div>

                <div className="my-6 border-t border-white/20 mx-6"></div>

                <div className="flex flex-col gap-1 px-3">
                    <OpLink to="/check" label="CHEQUEO" />
                    <OpLink to="/import" label="IMPORTACION" />
                    <OpLink to="/print" label="IMPRESION" />
                </div>
            </Sider>

            <AntLayout style={{ background: 'transparent' }}>
                <Content className="p-6 h-screen overflow-hidden">
                    <div className="glass-panel rounded-2xl h-full overflow-hidden shadow-sm relative">
                        <Outlet />
                    </div>
                </Content>
            </AntLayout>
        </AntLayout>
    );
};

export default AppLayout;
