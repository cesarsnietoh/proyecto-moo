import React, { useState, useEffect } from 'react';
import { Tabs, Spin, message } from 'antd';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import ExpectedTab from '../components/receptions/ExpectedTab';
import ReceivedTab from '../components/receptions/ReceivedTab';
import ComparisonTab from '../components/receptions/ComparisonTab';
import axios from 'axios';

const ReceptionAudit = () => {
    const { receptionId } = useParams();
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('1');
    const [reception, setReception] = useState(null);
    const [loading, setLoading] = useState(true);

    const API_URL = 'http://localhost:3001/api';

    useEffect(() => {
        if (receptionId) {
            fetchReception();
        }
    }, [receptionId]);

    const fetchReception = async () => {
        try {
            const res = await axios.get(`${API_URL}/receptions/${receptionId}`);
            setReception(res.data);
        } catch (error) {
            message.error('Error al cargar recepción');
        } finally {
            setLoading(false);
        }
    };

    const tabItems = [
        {
            key: '1',
            label: '📋 PEDIDO',
            children: <ExpectedTab receptionId={receptionId} onRefresh={fetchReception} />
        },
        {
            key: '2',
            label: '📦 RECIBIDO',
            children: <ReceivedTab receptionId={receptionId} onRefresh={fetchReception} />
        },
        {
            key: '3',
            label: '📊 REPORTE',
            children: <ComparisonTab receptionId={receptionId} />
        }
    ];

    if (loading) {
        return (
            <div className="flex items-center justify-center h-screen">
                <Spin size="large" tip="Cargando recepción..." />
            </div>
        );
    }

    return (
        <div className="flex flex-col h-screen bg-gray-50">
            {/* Header */}
            <div className="px-6 py-4 bg-white border-b border-gray-200 shadow-sm">
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate('/check')}
                            className="text-indigo-600 hover:text-indigo-800 transition-colors"
                        >
                            <ArrowLeftOutlined className="text-xl" />
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold text-gray-800">
                                Recepción #{receptionId}
                            </h1>
                            <p className="text-sm text-gray-500">
                                Proveedor: <strong className="text-indigo-600">{reception?.supplier_name || 'Sin proveedor'}</strong>
                                {' • '}
                                Fecha: <strong>{new Date(reception?.date).toLocaleDateString()}</strong>
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex-1 overflow-hidden px-6 py-4">
                <Tabs
                    activeKey={activeTab}
                    onChange={setActiveTab}
                    items={tabItems}
                    size="large"
                    className="h-full"
                    type="card"
                />
            </div>
        </div>
    );
};

export default ReceptionAudit;
