import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, message, Modal, Switch } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import axios from 'axios';
import SupplierFormModal from '../components/SupplierFormModal';

const { Search } = Input;

const Suppliers = () => {
    const [suppliers, setSuppliers] = useState([]);
    const [filteredSuppliers, setFilteredSuppliers] = useState([]);
    const [loading, setLoading] = useState(false);

    // Conflict Resolution State
    const [conflictModal, setConflictModal] = useState({ visible: false, data: null, supplierId: null });
    const [deleteOptions, setDeleteOptions] = useState({ products: false, orders: false });

    // Modal State
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState(null);

    const API_URL = 'http://localhost:3001/api/suppliers';

    useEffect(() => {
        fetchSuppliers();
    }, []);

    const fetchSuppliers = async () => {
        setLoading(true);
        try {
            const res = await axios.get(API_URL);
            setSuppliers(res.data);
            setFilteredSuppliers(res.data);
        } catch (error) {
            message.error('Error al cargar proveedores');
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = (value) => {
        const lower = value.toLowerCase();
        const filtered = suppliers.filter(s => s.name.toLowerCase().includes(lower));
        setFilteredSuppliers(filtered);
    };

    const handleSave = async (values) => {
        try {
            if (editingSupplier) {
                await axios.put(`${API_URL}/${editingSupplier.id}`, values);
                message.success('Proveedor actualizado');
            } else {
                await axios.post(API_URL, values);
                message.success('Proveedor creado');
            }
            setIsModalVisible(false);
            setEditingSupplier(null);
            fetchSuppliers();
        } catch (error) {
            console.error('Save error:', error);
            const errorMsg = error.response?.data?.error || error.message || 'Error desconocido';
            message.error(`Error al guardar: ${errorMsg}`);
        }
    };

    const handleDelete = (id) => {
        Modal.confirm({
            title: '¿Eliminar proveedor?',
            content: 'Iniciando verificación...',
            okText: 'Verificar',
            okType: 'danger',
            cancelText: 'Cancelar',
            onOk: async () => {
                try {
                    await axios.delete(`${API_URL}/${id}`);
                    message.success('Proveedor eliminado');
                    fetchSuppliers();
                } catch (error) {
                    if (error.response && error.response.status === 409) {
                        // Conflict found - Open Resolution Modal
                        setDeleteOptions({ products: false, orders: false }); // Reset defaults
                        setConflictModal({
                            visible: true,
                            data: error.response.data.details,
                            supplierId: id
                        });
                    } else {
                        const errorMsg = error.response?.data?.error || 'Error al borrar';
                        message.error(errorMsg);
                    }
                }
            }
        });
    };

    const executeSelectiveDelete = async () => {
        try {
            await axios.post(`${API_URL}/${conflictModal.supplierId}/delete-confirm`, {
                deleteProducts: deleteOptions.products,
                deleteOrders: deleteOptions.orders
            });
            message.success('Eliminación completada correctamente');
            setConflictModal({ visible: false, data: null, supplierId: null });
            fetchSuppliers();
        } catch (error) {
            message.error('Error al ejecutar eliminación selectiva');
            console.error(error);
        }
    };

    const openModal = (supplier = null) => {
        setEditingSupplier(supplier);
        setIsModalVisible(true);
    };

    const columns = [
        {
            title: 'ID',
            dataIndex: 'id',
            key: 'id',
            width: 80,
            render: (id) => <span className="font-mono text-gray-500">#{id}</span>
        },
        {
            title: 'NOMBRE DEL PROVEEDOR',
            dataIndex: 'name',
            key: 'name',
            render: (name) => <span className="font-bold text-gray-700">{name}</span>
        },
        {
            title: '',
            key: 'action',
            width: 120,
            align: 'right',
            render: (_, record) => (
                <Space size="middle">
                    <Button
                        icon={<EditOutlined />}
                        className="text-blue-600 border-blue-200 hover:bg-blue-50"
                        onClick={() => openModal(record)}
                    />
                    <Button
                        icon={<DeleteOutlined />}
                        danger
                        className="border-red-200 hover:bg-red-50"
                        onClick={() => handleDelete(record.id)}
                    />
                </Space>
            ),
        },
    ];

    return (
        <div className="flex flex-col h-full bg-transparent">
            {/* HEADER */}
            <div className="px-8 py-6 flex justify-between items-center bg-white/50 backdrop-blur-sm border-b border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="w-1.5 h-8 bg-indigo-600 rounded-full shadow-sm"></div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800 tracking-tight leading-none">Proveedores</h1>
                        <p className="text-xs text-gray-500 font-medium mt-1">Gestión de socios comerciales</p>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="flex-1 max-w-lg mx-12">
                    <Input
                        prefix={<SearchOutlined className="text-gray-400" />}
                        placeholder="Buscar proveedor..."
                        className="rounded-xl border-0 bg-white shadow-sm hover:shadow-md transition-shadow"
                        size="large"
                        allowClear
                        onChange={(e) => handleSearch(e.target.value)}
                    />
                </div>

                <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => openModal(null)}
                    size="large"
                    className="h-11 px-6 font-semibold shadow-indigo-200 shadow-lg"
                >
                    Nuevo Proveedor
                </Button>
            </div>

            {/* TABLE */}
            <div className="flex-1 p-8 overflow-hidden">
                <Table
                    columns={columns}
                    dataSource={filteredSuppliers}
                    rowKey="id"
                    loading={loading}
                    pagination={{
                        pageSize: 50,
                        showSizeChanger: true,
                        pageSizeOptions: ['10', '25', '50', '100', '200'],
                        showTotal: (total, range) => `${range[0]}-${range[1]} de ${total} proveedores`
                    }}
                    className="ant-table-striped"
                    rowClassName={(record, index) => index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}
                    scroll={{ y: 'calc(100vh - 240px)' }}
                />
            </div>

            <SupplierFormModal
                visible={isModalVisible}
                onCancel={() => setIsModalVisible(false)}
                onSave={handleSave}
                editingSupplier={editingSupplier}
            />

            <Modal
                title={<div className="flex items-center gap-2 text-orange-600"><span className="text-xl">⚠️</span> <span className="font-bold">Acción Requerida</span></div>}
                visible={conflictModal.visible}
                onCancel={() => setConflictModal({ visible: false, data: null, supplierId: null })}
                footer={[
                    <Button key="cancel" onClick={() => setConflictModal({ visible: false, data: null, supplierId: null })}>
                        Cancelar
                    </Button>,
                    <Button key="submit" type="primary" danger onClick={executeSelectiveDelete}>
                        Confirmar Eliminación
                    </Button>
                ]}
            >
                <div className="py-4">
                    <p className="text-gray-600 mb-4">
                        El proveedor tiene datos asociados. Selecciona qué deseas hacer con ellos:
                    </p>

                    <div className="bg-orange-50 p-4 rounded-lg border border-orange-100 flex flex-col gap-4">
                        {conflictModal.data?.products > 0 && (
                            <div className="flex justify-between items-center">
                                <div>
                                    <span className="font-bold block text-gray-800">{conflictModal.data.products} Productos</span>
                                    <span className="text-xs text-gray-500">
                                        {deleteOptions.products ? 'Se eliminarán permanentemente' : 'Se desvincularán (quedarán sin proveedor)'}
                                    </span>
                                </div>
                                <Switch
                                    checkedChildren="Borrar"
                                    unCheckedChildren="Conservar"
                                    checked={deleteOptions.products}
                                    onChange={(val) => setDeleteOptions(prev => ({ ...prev, products: val }))}
                                    className={deleteOptions.products ? "bg-red-500" : "bg-gray-400"}
                                />
                            </div>
                        )}

                        {conflictModal.data?.orders > 0 && (
                            <div className="flex justify-between items-center">
                                <div>
                                    <span className="font-bold block text-gray-800">{conflictModal.data.orders} Pedidos</span>
                                    <span className="text-xs text-gray-500">
                                        {deleteOptions.orders ? 'Se eliminarán permanentemente' : 'Se desvincularán (quedarán sin proveedor)'}
                                    </span>
                                </div>
                                <Switch
                                    checkedChildren="Borrar"
                                    unCheckedChildren="Conservar"
                                    checked={deleteOptions.orders}
                                    onChange={(val) => setDeleteOptions(prev => ({ ...prev, orders: val }))}
                                    className={deleteOptions.orders ? "bg-red-500" : "bg-gray-400"}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default Suppliers;
