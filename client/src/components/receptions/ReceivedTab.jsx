import React, { useState, useEffect } from 'react';
import { Input, Button, Card, Table, message, InputNumber, Tag, Spin, Modal, Empty, Progress } from 'antd';
import { SearchOutlined, PlusOutlined, DeleteOutlined, CheckOutlined, BarcodeOutlined } from '@ant-design/icons';
import axios from 'axios';
import ProductFormModal from '../ProductFormModal';

const ReceivedTab = ({ receptionId, onRefresh }) => {
    const [expectedItems, setExpectedItems] = useState([]);
    const [scannedItems, setScannedItems] = useState([]);
    const [searchResults, setSearchResults] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [showProductModal, setShowProductModal] = useState(false);
    const [categories, setCategories] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(false);

    const API_URL = 'http://localhost:3001/api';

    useEffect(() => {
        if (receptionId) {
            loadData();
        }
        fetchCategories();
        fetchSuppliers();
    }, [receptionId]);

    const loadData = async () => {
        setLoading(true);
        try {
            const [expRes, recRes] = await Promise.all([
                axios.get(`${API_URL}/receptions/${receptionId}/expected`),
                axios.get(`${API_URL}/receptions/${receptionId}/received`)
            ]);
            setExpectedItems(expRes.data);
            setScannedItems(recRes.data);
        } catch (error) {
            console.error('Error loading data:', error);
            message.error('Error al cargar datos');
        } finally {
            setLoading(false);
        }
    };

    const fetchCategories = async () => {
        try {
            const res = await axios.get(`${API_URL}/categories`);
            setCategories(res.data);
        } catch (error) {
            console.error('Error loading categories');
        }
    };

    const fetchSuppliers = async () => {
        try {
            const res = await axios.get(`${API_URL}/suppliers`);
            setSuppliers(res.data);
        } catch (error) {
            console.error('Error loading suppliers');
        }
    };

    const handleSearch = async (value) => {
        if (!value || value.trim() === '') {
            setSearchResults([]);
            return;
        }

        setSearching(true);
        try {
            // 1. Search in DB
            const res = await axios.get(`${API_URL}/products/search?q=${value}`);
            const dbResults = res.data;

            // 2. Search in Expected Items (fuzzy)
            const matchEx = expectedItems.filter(e =>
                (e.product_sku && e.product_sku.toLowerCase().includes(value.toLowerCase())) ||
                (e.product_name && e.product_name.toLowerCase().includes(value.toLowerCase()))
            );

            // 3. Create virtual results for expected items that are NOT in DB results (avoid duplicates)
            // matching by SKU or Barcode
            const expectedResults = matchEx
                .filter(e => !dbResults.some(db => db.sku === e.product_sku || db.barcode === e.product_sku))
                .map(m => ({
                    id: null,
                    name: m.product_name,
                    sku: m.product_sku,
                    barcode: m.product_sku,
                    cost: m.price,
                    isNew: true
                }));

            // Combine: DB matches first, then valid Expected matches
            setSearchResults([...dbResults, ...expectedResults]);
        } catch (error) {
            console.error(error);
            message.error('Error en búsqueda');
        } finally {
            setSearching(false);
        }
    };

    // New function to open modal with pre-filled search query
    const handleOpenCreateModal = () => {
        setShowProductModal(true);
    };

    const handleConfirmItem = async (product, quantity) => {
        try {
            await axios.post(`${API_URL}/receptions/${receptionId}/received`, {
                product_id: product.id, // Can be null if new
                sku: product.sku,
                name: product.name,
                price: product.cost,
                barcode: product.barcode || product.sku, // Ensure barcode exists
                quantity: quantity
            });

            message.success('✅ Item confirmado y guardado');
            setSearchQuery('');
            setSearchResults([]);
            loadData(); // Reload to get updated IDs and totals
            if (onRefresh) onRefresh();
        } catch (error) {
            message.error('Error al confirmar item');
            console.error(error);
        }
    };

    const handleRemoveScanned = async (itemId) => {
        try {
            await axios.delete(`${API_URL}/receptions/${receptionId}/received/${itemId}`);
            message.success('Item eliminado');
            loadData();
        } catch (error) {
            message.error('Error al eliminar');
        }
    };

    const handleSaveProduct = async (values) => {
        try {
            const res = await axios.post(`${API_URL}/products`, values);
            message.success('Producto creado exitosamente');
            setShowProductModal(false);

            // Auto-add to scanned items
            handleConfirmItem(res.data, 1);
        } catch (error) {
            message.error('Error al crear producto');
        }
    };

    const ProductCard = ({ product }) => {
        const [qty, setQty] = useState(1);

        // Check if this product is in expected list
        const isExpected = expectedItems.some(e =>
            e.product_sku === product.sku || e.product_sku === product.barcode
        );

        return (
            <Card
                className={`mb-3 hover:shadow-md transition-shadow border rounded-lg ${isExpected ? 'border-green-300 bg-green-50' : 'border-gray-200'
                    }`}
                size="small"
            >
                <div className="space-y-2">
                    <div className="flex justify-between items-start">
                        <div>
                            <h3 className="font-bold text-gray-800 text-sm mb-1">{product.name}</h3>
                            {product.isNew && <Tag color="blue">Nuevo (del CSV)</Tag>}
                        </div>
                        {isExpected && <Tag color="success">En pedido</Tag>}
                    </div>
                    <div className="text-xs text-gray-500 grid grid-cols-2 gap-1">
                        <div>SKU: <span className="font-mono font-semibold">{product.sku || 'N/A'}</span></div>
                        <div>Código: <span className="font-mono">{product.barcode || 'N/A'}</span></div>
                        <div>Costo: <span className="font-bold text-green-600">${product.cost || 0}</span></div>
                    </div>

                    <div className="flex gap-2 items-end">
                        <div className="flex-1">
                            <label className="text-xs text-gray-600 block mb-1">Cantidad</label>
                            <InputNumber
                                min={1}
                                value={qty}
                                onChange={setQty}
                                className="w-full"
                                size="small"
                            />
                        </div>
                        <Button
                            type="primary"
                            icon={<CheckOutlined />}
                            onClick={() => handleConfirmItem(product, qty)}
                            className="bg-green-600 hover:bg-green-700 border-none"
                            size="small"
                        >
                            Confirmar
                        </Button>
                    </div>
                </div>
            </Card>
        );
    };

    const expectedColumns = [
        {
            title: 'Detalle Producto',
            key: 'detail',
            render: (_, record) => (
                <div className="flex flex-col">
                    <span className="font-bold text-gray-800 text-sm">{record.product_name}</span>
                    <div className="flex gap-2 mt-1">
                        <Tag color="geekblue" className="font-mono text-xs">{record.product_sku}</Tag>
                        <span className="text-xs text-gray-500">Esp: <span className="font-bold text-black">{record.quantity}</span></span>
                    </div>
                </div>
            )
        },
        {
            title: 'Progreso',
            key: 'status',
            width: 100,
            render: (_, record) => {
                // Find how many received
                // We need to match by sku because we might not have product_id in expectedItems
                const scanned = scannedItems.find(s =>
                    s.sku === record.product_sku || s.barcode === record.product_sku
                );

                const recQty = scanned ? scanned.quantity : 0;
                const percent = Math.min(100, Math.round((recQty / record.quantity) * 100));

                let statusColor = 'normal';
                if (recQty > record.quantity) statusColor = 'exception';
                if (recQty === record.quantity) statusColor = 'success';

                return (
                    <div className="flex flex-col items-center">
                        <Progress type="circle" percent={percent} width={30} status={statusColor} showInfo={false} />
                        <div className="text-xs mt-1 font-bold">
                            {recQty} / {record.quantity}
                        </div>
                    </div>
                );
            }
        }
    ];

    const scannedColumns = [
        {
            title: 'Producto Confirmado',
            dataIndex: 'product_name',
            key: 'product_name',
            render: (text, record) => (
                <div>
                    <div className="font-bold text-sm text-green-900">{text}</div>
                    <div className="text-xs text-gray-500">{record.sku || record.barcode}</div>
                </div>
            )
        },
        {
            title: 'Cant.',
            dataIndex: 'quantity',
            key: 'quantity',
            width: 60,
            align: 'center',
            render: (val) => <span className="font-bold text-green-600 text-lg">{val}</span>
        },
        {
            title: '',
            key: 'actions',
            width: 40,
            render: (_, record) => (
                <Button
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    size="small"
                    onClick={() => handleRemoveScanned(record.id)}
                />
            )
        }
    ];

    return (
        <div className="flex h-full gap-4">
            {/* LEFT: Expected Items */}
            <div className="w-5/12 flex flex-col bg-white rounded-xl shadow p-4 border border-gray-100">
                <div className="flex justify-between items-center mb-3 border-b pb-2">
                    <h2 className="text-lg font-bold text-gray-700">📋 Lista Esperada</h2>
                    <Tag>{expectedItems.length} items</Tag>
                </div>

                {expectedItems.length === 0 ? (
                    <Empty description="No hay items esperados" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                ) : (
                    <Table
                        columns={expectedColumns}
                        dataSource={expectedItems}
                        rowKey="id"
                        pagination={false}
                        size="small"
                        scroll={{ y: 'calc(100vh - 350px)' }}
                        className="border-t"
                        loading={loading}
                    />
                )}
            </div>

            {/* RIGHT: Scanning + Scanned Items */}
            <div className="w-7/12 flex flex-col gap-4">
                {/* Search Section */}
                <div className="bg-blue-50 rounded-xl p-4 border border-blue-100 shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                        <h2 className="text-lg font-bold text-blue-800 flex items-center gap-2">
                            <BarcodeOutlined /> Pistoleo
                        </h2>
                        <Button
                            type="primary"
                            ghost
                            icon={<PlusOutlined />}
                            onClick={() => setShowProductModal(true)}
                            size="small"
                        >
                            Crear Producto
                        </Button>
                    </div>
                    <Input
                        size="large"
                        placeholder="Escanear producto..."
                        prefix={<SearchOutlined />}
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value);
                            handleSearch(e.target.value);
                        }}
                        className="shadow-sm rounded-lg mb-3"
                        autoFocus
                    />

                    <div className="max-h-64 overflow-auto min-h-[100px]">
                        {searching && (
                            <div className="flex justify-center py-8">
                                <Spin />
                            </div>
                        )}
                        {!searching && searchResults.length > 0 && (
                            <div>
                                <div className="text-xs text-gray-500 mb-2 font-bold uppercase tracking-wide">Resultados</div>
                                {searchResults.map((product, idx) => (
                                    <ProductCard key={idx} product={product} />
                                ))}
                            </div>
                        )}
                        {!searching && searchQuery && searchResults.length === 0 && (
                            <div className="text-center text-gray-400 py-8 flex flex-col items-center">
                                <BarcodeOutlined className="text-3xl mb-2 opacity-50" />
                                <span>No encontrado en BD ni en Lista Esperada</span>
                                <Button
                                    type="link"
                                    onClick={() => setShowProductModal(true)}
                                >
                                    Crear manualmente
                                </Button>
                            </div>
                        )}
                        {!searching && !searchQuery && (
                            <div className="text-center text-gray-400 py-4 text-xs">
                                Escanea un código o busca por nombre
                            </div>
                        )}
                    </div>
                </div>

                {/* Scanned Items */}
                <div className="flex-1 bg-white rounded-xl shadow p-4 border border-green-100 flex flex-col">
                    <div className="flex justify-between items-center mb-2">
                        <h2 className="text-lg font-bold text-green-800">✅ Recibidos</h2>
                        <Tag color="green" className="text-lg px-3 py-1 font-bold">{scannedItems.length}</Tag>
                    </div>
                    <div className="flex-1 overflow-hidden">
                        <Table
                            columns={scannedColumns}
                            dataSource={scannedItems}
                            rowKey="id"
                            pagination={false}
                            size="small"
                            scroll={{ y: 'calc(100vh - 650px)' }}
                            loading={loading}
                        />
                    </div>
                </div>
            </div>

            {/* Product Creation Modal */}
            {showProductModal && (
                <ProductFormModal
                    open={showProductModal}
                    onCancel={() => setShowProductModal(false)}
                    onSave={handleSaveProduct}
                    categories={categories}
                    suppliers={suppliers}
                    editingProduct={{ sku: searchQuery }}
                />
            )}
        </div>
    );
};

export default ReceivedTab;
