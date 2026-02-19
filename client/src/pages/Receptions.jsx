import React, { useState, useEffect } from 'react';
import { Table, Button, message, Tag, Modal, Select } from 'antd';
import { PlusOutlined, EyeOutlined, DeleteOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import dayjs from 'dayjs';

const Receptions = () => {
    const [receptions, setReceptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [suppliers, setSuppliers] = useState([]);
    const [newReception, setNewReception] = useState({
        supplier_id: null,
        date: dayjs()
    });

    const navigate = useNavigate();
    const API_URL = 'http://localhost:3001/api';

    useEffect(() => {
        fetchReceptions();
        fetchSuppliers();
    }, []);

    const fetchReceptions = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/receptions`);
            setReceptions(res.data || []);
        } catch (error) {
            console.error('Error loading receptions:', error);
            message.error('Error al cargar recepciones: ' + (error.response?.data?.error || error.message));
            setReceptions([]); // Set empty array on error
        } finally {
            setLoading(false);
        }
    };

    const fetchSuppliers = async () => {
        try {
            const res = await axios.get(`${API_URL}/suppliers`);
            setSuppliers(res.data);
        } catch (error) {
            message.error('Error al cargar proveedores');
        }
    };

    const handleCreateReception = async () => {
        if (!newReception.supplier_id) {
            message.warning('Selecciona un proveedor');
            return;
        }

        try {
            const res = await axios.post(`${API_URL}/receptions`, {
                supplier_id: newReception.supplier_id,
                status: 'draft'
            });

            message.success('Recepción creada');
            setShowCreateModal(false);
            setNewReception({ supplier_id: null, date: dayjs() });

            // Navigate to the new reception
            navigate(`/check/${res.data.id}`);
        } catch (error) {
            console.error('Error creating reception:', error);
            console.error('Error details:', error.response?.data);
            message.error('Error al crear recepción: ' + (error.response?.data?.error || error.message));
        }
    };

    const handleDeleteReception = async (id) => {
        Modal.confirm({
            title: '¿Eliminar esta recepción?',
            content: 'Esta acción no se puede deshacer',
            okText: 'Eliminar',
            okType: 'danger',
            cancelText: 'Cancelar',
            onOk: async () => {
                try {
                    await axios.delete(`${API_URL}/receptions/${id}`);
                    message.success('Recepción eliminada');
                    fetchReceptions();
                } catch (error) {
                    message.error('Error al eliminar');
                }
            }
        });
    };

    const handleDuplicateReception = async (id) => {
        try {
            const res = await axios.post(`${API_URL}/receptions/${id}/duplicate`);
            message.success('Recepción duplicada');
            navigate(`/check/${res.data.id}`);
        } catch (error) {
            message.error('Error al duplicar');
        }
    };

    const columns = [
        {
            title: 'ID',
            dataIndex: 'id',
            key: 'id',
            width: 80,
            render: (val) => <span className="font-mono font-bold text-indigo-600">#{val}</span>
        },
        {
            title: 'Proveedor',
            dataIndex: 'supplier_name',
            key: 'supplier',
            render: (text) => <span className="font-semibold text-gray-700">{text || 'Sin proveedor'}</span>
        },
        {
            title: 'Fecha',
            dataIndex: 'date',
            key: 'date',
            width: 180,
            render: (val) => {
                const date = dayjs(val);
                return (
                    <div>
                        <div className="font-semibold">{date.format('DD/MM/YYYY')}</div>
                        <div className="text-xs text-gray-500">{date.format('HH:mm')}</div>
                    </div>
                );
            }
        },
        {
            title: 'Estado',
            dataIndex: 'status',
            key: 'status',
            width: 120,
            render: (status) => {
                const colors = {
                    draft: 'default',
                    completed: 'success',
                    pending: 'warning'
                };
                const labels = {
                    draft: 'Borrador',
                    completed: 'Completado',
                    pending: 'Pendiente'
                };
                return <Tag color={colors[status] || 'default'}>{labels[status] || status}</Tag>;
            }
        },
        {
            title: 'Items Esperados',
            key: 'expected_count',
            width: 140,
            align: 'center',
            render: (_, record) => (
                <span className="font-bold text-blue-600">{record.expected_count || 0}</span>
            )
        },
        {
            title: 'Items Recibidos',
            key: 'received_count',
            width: 140,
            align: 'center',
            render: (_, record) => (
                <span className="font-bold text-green-600">{record.received_count || 0}</span>
            )
        },
        {
            title: 'Acciones',
            key: 'actions',
            width: 120,
            fixed: 'right',
            render: (_, record) => (
                <div className="flex gap-2">
                    <Button
                        type="primary"
                        icon={<EyeOutlined />}
                        size="small"
                        onClick={() => navigate(`/check/${record.id}`)}
                    >
                        Ver
                    </Button>
                    <Button
                        type="default"
                        icon={<PlusOutlined />}
                        size="small"
                        onClick={() => handleDuplicateReception(record.id)}
                        title="Duplicar"
                    />
                    <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        size="small"
                        onClick={() => handleDeleteReception(record.id)}
                    />
                </div>
            )
        }
    ];

    return (
        <div className="flex flex-col h-full p-6">
            <div className="mb-6 flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">🔍 Auditoría de Recepción (CHEQUEO)</h1>
                    <p className="text-sm text-gray-500">Gestiona las recepciones y compara lo esperado vs lo recibido</p>
                </div>
                <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    size="large"
                    onClick={() => setShowCreateModal(true)}
                    className="bg-indigo-600 hover:bg-indigo-700"
                >
                    Nueva Recepción
                </Button>
            </div>

            <Table
                columns={columns}
                dataSource={receptions}
                rowKey="id"
                loading={loading}
                className="bg-white rounded-xl shadow"
                pagination={{
                    pageSize: 50,
                    showSizeChanger: true,
                    pageSizeOptions: ['10', '25', '50', '100', '200'],
                    showTotal: (total) => `Total: ${total} recepciones`
                }}
            />

            {/* Create Reception Modal */}
            <Modal
                title="Nueva Recepción"
                open={showCreateModal}
                onOk={handleCreateReception}
                onCancel={() => {
                    setShowCreateModal(false);
                    setNewReception({ supplier_id: null, date: dayjs() });
                }}
                okText="Crear"
                cancelText="Cancelar"
            >
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Proveedor *
                        </label>
                        <Select
                            showSearch
                            placeholder="Selecciona un proveedor"
                            className="w-full"
                            size="large"
                            value={newReception.supplier_id}
                            onChange={(value) => setNewReception({ ...newReception, supplier_id: value })}
                            filterOption={(input, option) =>
                                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                            }
                            options={suppliers.map(s => ({ value: s.id, label: s.name }))}
                        />
                    </div>
                    <p className="text-xs text-gray-500">La fecha se registrará automáticamente</p>
                </div>
            </Modal>
        </div>
    );
};

export default Receptions;
