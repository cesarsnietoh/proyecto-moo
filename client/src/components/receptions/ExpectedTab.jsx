import React, { useState, useEffect } from 'react';
import { Table, Button, Upload, message, Empty, Select, Modal, Spin } from 'antd';
import { UploadOutlined, SaveOutlined } from '@ant-design/icons';
import Papa from 'papaparse';
import axios from 'axios';

const ExpectedTab = ({ receptionId, onRefresh }) => {
    const [items, setItems] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [showSupplierModal, setShowSupplierModal] = useState(false);
    const [pendingData, setPendingData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const API_URL = 'http://localhost:3001/api';

    useEffect(() => {
        if (receptionId) {
            loadExpectedItems();
            fetchReceptionDetails();
        }
        fetchSuppliers();
    }, [receptionId]);

    const fetchReceptionDetails = async () => {
        try {
            const res = await axios.get(`${API_URL}/receptions`);
            const current = res.data.find(r => r.id === parseInt(receptionId));
            if (current && current.supplier_name) {
                // If supplier already set, show it
                setSelectedSupplier({ id: current.supplier_id, name: current.supplier_name });
            }
        } catch (error) {
            console.error('Error fetching details');
        }
    };

    const loadExpectedItems = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/receptions/${receptionId}/expected`);
            setItems(res.data);
        } catch (error) {
            console.error('Error loading expected items');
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

    const handleCSVUpload = (file) => {
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                const parsed = results.data
                    .filter(row => row.SKU || row.sku || row.Barcode || row.barcode)
                    .map((row, index) => ({
                        // Normalize keys
                        sku: row.SKU || row.sku || row.Barcode || row.barcode,
                        name: row.NOMBRE || row.nombre || row.name || row.NAME || row.Product || 'Item ' + (index + 1),
                        quantity: parseInt(row.CANTIDAD || row.cantidad || row.quantity || row.QUANTITY || row.Qty || 0),
                        price: parseFloat(row.PRECIO || row.precio || row.price || row.PRICE || row.Cost || 0)
                    }));

                if (parsed.length === 0) {
                    message.error('No se encontraron items válidos en el CSV');
                    return;
                }

                // Show supplier selection modal
                setPendingData(parsed);
                setShowSupplierModal(true);
            },
            error: () => {
                message.error('Error al leer CSV');
            }
        });

        return false; // Prevent auto upload
    };

    const handleConfirmUpload = async () => {
        if (!selectedSupplier) {
            message.warning('Selecciona un proveedor');
            return;
        }

        setSaving(true);
        try {
            // 1. Update reception supplier
            await axios.put(`${API_URL}/receptions/${receptionId}`, {
                supplier_id: selectedSupplier.id
            });

            // 2. Upload items logic - we need a specialized endpoint or just post raw data
            // The backend endpoint expects a FILE, but we already parsed it client-side.
            // Let's use a JSON endpoint if possible, or we have to construct a file object.
            // Actually, the backend `receptions.js` has `router.post('/:id/upload-expected', upload.single('file')...`
            // But we can also just create a new endpoint/logic to save JSON array directly which is cleaner.
            // For now, let's create a temporary file object or use a new endpoint.
            // Wait, looking at server code, it parses CSV file.
            // Better to add a JSON endpoint to server or trick it. 
            // Let's ADD a new endpoint to server for JSON upload, it's safer.
            // ...Wait, I can't easily modify server right now without checking if I can add lines.
            // `multi_replace` is available.

            // Let's assume I will add `router.post('/:id/expected-json', ...)` to backend.
            await axios.post(`${API_URL}/receptions/${receptionId}/expected-json`, {
                items: pendingData
            });

            message.success(`${pendingData.length} items cargados corectamente`);
            setShowSupplierModal(false);
            setPendingData(null);
            loadExpectedItems();
            if (onRefresh) onRefresh();

        } catch (error) {
            console.error(error);
            message.error('Error al guardar datos: ' + (error.response?.data?.error || error.message));
        } finally {
            setSaving(false);
        }
    };

    const columns = [
        {
            title: 'SKU',
            dataIndex: 'product_sku',
            key: 'sku',
            width: 150,
            render: (text) => <span className="font-mono font-semibold">{text}</span>
        },
        {
            title: 'Nombre del Producto',
            dataIndex: 'product_name',
            key: 'name',
            render: (text) => <span className="font-semibold text-gray-700">{text}</span>
        },
        {
            title: 'Cantidad Esperada',
            dataIndex: 'quantity',
            key: 'quantity',
            width: 140,
            align: 'center',
            render: (val) => <span className="font-bold text-blue-600 text-lg">{val}</span>
        },
        {
            title: 'Precio Unit.',
            dataIndex: 'price',
            key: 'price',
            width: 120,
            align: 'right',
            render: (val) => <span className="font-bold text-green-600">${val?.toLocaleString()}</span>
        }
    ];

    const totalExpected = items.reduce((sum, item) => sum + (item.quantity * item.price), 0);

    return (
        <div className="h-full flex flex-col">
            <div className="mb-4 flex justify-between items-center">
                <div>
                    <h2 className="text-lg font-bold text-gray-700">📋 Orden de Compra del Proveedor</h2>
                    <p className="text-sm text-gray-500">
                        {selectedSupplier ? (
                            <span>Proveedor: <strong className="text-indigo-600">{selectedSupplier.name}</strong></span>
                        ) : (
                            <span>Carga el CSV para comenzar</span>
                        )}
                    </p>
                </div>
                <div className="flex gap-2">
                    {items.length > 0 && (
                        <Button
                            danger
                            onClick={async () => {
                                await axios.delete(`${API_URL}/receptions/${receptionId}/expected`);
                                setItems([]);
                                if (onRefresh) onRefresh();
                            }}
                        >
                            Limpiar Lista
                        </Button>
                    )}
                    <Upload
                        beforeUpload={handleCSVUpload}
                        showUploadList={false}
                        accept=".csv"
                    >
                        <Button icon={<UploadOutlined />} size="large" type="primary">
                            Cargar Archivo CSV
                        </Button>
                    </Upload>
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center py-20"><Spin size="large" /></div>
            ) : items.length === 0 ? (
                <Empty
                    description="No hay datos cargados."
                    className="mt-20"
                />
            ) : (
                <>
                    <Table
                        columns={columns}
                        dataSource={items}
                        rowKey="id"
                        className="bg-white rounded-xl shadow"
                        pagination={false}
                        scroll={{ y: 'calc(100vh - 450px)' }}
                        size="small"
                    />
                    <div className="mt-4 bg-indigo-50 border border-indigo-200 rounded-lg p-4">
                        <div className="flex justify-between items-center">
                            <div>
                                <div className="text-sm text-gray-600">Total Items: <span className="font-bold text-lg text-gray-800">{items.length}</span></div>
                                <div className="text-sm text-gray-600">Cantidad Total: <span className="font-bold text-lg text-blue-600">{items.reduce((s, i) => s + i.quantity, 0)}</span></div>
                            </div>
                            <div className="text-right">
                                <div className="text-sm text-gray-600">Valor Total Esperado</div>
                                <div className="text-2xl font-bold text-green-600">${totalExpected.toLocaleString()}</div>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* Supplier Selection Modal */}
            <Modal
                title="Confirmar Carga de Pedido"
                open={showSupplierModal}
                onOk={handleConfirmUpload}
                onCancel={() => {
                    setShowSupplierModal(false);
                    setPendingData(null);
                }}
                confirmLoading={saving}
                okText="Guardar y Continuar"
                cancelText="Cancelar"
            >
                <div className="space-y-4">
                    <p className="text-gray-600">
                        Se detectaron <strong>{pendingData?.length || 0}</strong> productos en el archivo.
                    </p>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Proveedor asociado</label>
                        <Select
                            showSearch
                            placeholder="Selecciona un proveedor"
                            className="w-full"
                            size="large"
                            value={selectedSupplier?.id}
                            onChange={(value) => {
                                const supplier = suppliers.find(s => s.id === value);
                                setSelectedSupplier(supplier);
                            }}
                            filterOption={(input, option) =>
                                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                            }
                            options={suppliers.map(s => ({ value: s.id, label: s.name }))}
                        />
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default ExpectedTab;
