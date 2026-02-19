import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Input, Button, Card, Table, message, InputNumber, Space, AutoComplete, Spin } from 'antd';
import { SearchOutlined, ArrowLeftOutlined, CopyOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import axios from 'axios';
import ProductFormModal from '../components/ProductFormModal';

const OrderDetail = () => {
    const { orderId } = useParams();
    const navigate = useNavigate();

    const [order, setOrder] = useState(null);
    const [items, setItems] = useState([]);
    const [searchOptions, setSearchOptions] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [loading, setLoading] = useState(true);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [quantity, setQuantity] = useState(1);
    const [unitCost, setUnitCost] = useState(0);

    // Modal states
    const [isProductModalVisible, setIsProductModalVisible] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [categories, setCategories] = useState([]);
    const [suppliers, setSuppliers] = useState([]);

    const API_URL = 'http://localhost:3001/api';

    useEffect(() => {
        fetchOrder();
        fetchItems();
        fetchCategories();
        fetchSuppliers();
    }, [orderId]);

    const fetchOrder = async () => {
        try {
            const res = await axios.get(`${API_URL}/orders`);
            const foundOrder = res.data.find(o => o.id === parseInt(orderId));
            setOrder(foundOrder);
            setLoading(false);
        } catch (error) {
            message.error('Error al cargar pedido');
            setLoading(false);
        }
    };

    const fetchItems = async () => {
        try {
            const res = await axios.get(`${API_URL}/orders/${orderId}/items`);
            setItems(res.data);
        } catch (error) {
            message.error('Error al cargar items');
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
        if (!value || value.length < 2) {
            setSearchOptions([]);
            setSelectedProduct(null);
            return;
        }

        setSearching(true);
        try {
            const res = await axios.get(`${API_URL}/products/search?q=${value}`);
            const options = res.data.map(p => ({
                value: p.sku,
                label: `${p.sku} - ${p.name}`,
                product: p
            }));
            setSearchOptions(options);

            // Auto-select if only one result
            if (res.data.length === 1) {
                setSelectedProduct(res.data[0]);
                setUnitCost(res.data[0].cost || 0);
            }
        } catch (error) {
            message.error('Error en búsqueda');
        } finally {
            setSearching(false);
        }
    };

    const handleSelectProduct = (value, option) => {
        setSelectedProduct(option.product);
        setUnitCost(option.product.cost || 0);
        setQuantity(1);
    };

    const handleAddToOrder = async () => {
        if (!selectedProduct || !quantity || !unitCost) {
            message.warning('Complete cantidad y costo');
            return;
        }

        try {
            await axios.post(`${API_URL}/orders/${orderId}/items`, {
                product_sku: selectedProduct.sku,
                quantity: quantity,
                unit_cost: unitCost
            });
            message.success('Producto agregado al pedido');
            fetchItems();
            // Reset
            setSelectedProduct(null);
            setSearchQuery('');
            setQuantity(1);
            setUnitCost(0);
        } catch (error) {
            message.error('Error al agregar producto');
        }
    };

    const handleDeleteItem = async (itemId) => {
        try {
            await axios.delete(`${API_URL}/orders/${orderId}/items/${itemId}`);
            message.success('Item eliminado');
            fetchItems();
        } catch (error) {
            message.error('Error al eliminar item');
        }
    };

    const handleCloneProduct = () => {
        if (!selectedProduct) return;
        setEditingProduct({
            ...selectedProduct,
            id: null,
            sku: '',
            barcode: ''
        });
        setIsProductModalVisible(true);
    };

    const handleCreateNewProduct = () => {
        setEditingProduct(null);
        setIsProductModalVisible(true);
    };

    const handleSaveProduct = async (productData) => {
        try {
            const response = await axios.post(`${API_URL}/products`, productData);
            message.success('Producto creado');
            setIsProductModalVisible(false);
            // Auto-select the new product
            setSelectedProduct(response.data);
            setUnitCost(response.data.cost || 0);
            setQuantity(1);
        } catch (error) {
            message.error('Error al crear producto');
        }
    };

    const total = items.reduce((sum, item) => sum + (item.subtotal || 0), 0);

    const columns = [
        {
            title: 'SKU',
            dataIndex: 'product_sku',
            key: 'sku',
            width: 120
        },
        {
            title: 'Producto',
            dataIndex: 'product_name',
            key: 'name'
        },
        {
            title: 'Cantidad',
            dataIndex: 'quantity',
            key: 'quantity',
            width: 100,
            render: (val) => <span className="font-bold">{val}</span>
        },
        {
            title: 'Costo Unitario',
            dataIndex: 'unit_cost',
            key: 'unit_cost',
            width: 130,
            render: (val) => `$ ${val?.toLocaleString() || 0}`
        },
        {
            title: 'Subtotal',
            dataIndex: 'subtotal',
            key: 'subtotal',
            width: 130,
            render: (val) => <span className="font-bold text-blue-600">$ {val?.toLocaleString() || 0}</span>
        },
        {
            title: 'Acciones',
            key: 'actions',
            width: 100,
            render: (_, record) => (
                <Button
                    type="link"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => handleDeleteItem(record.id)}
                >
                    Eliminar
                </Button>
            )
        }
    ];

    if (loading) return <Spin size="large" className="flex justify-center items-center h-screen" />;
    if (!order) return <div>Pedido no encontrado</div>;

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex items-center gap-4 mb-6">
                <Button
                    icon={<ArrowLeftOutlined />}
                    onClick={() => navigate('/import')}
                    size="large"
                >
                    Volver
                </Button>
                <div>
                    <h1 className="text-3xl font-bold text-gray-800">Pedido #{order.id}</h1>
                    <p className="text-gray-600">
                        Proveedor: <span className="font-semibold">{order.supplier_name || 'Sin proveedor'}</span>
                        {' • '}
                        Fecha: <span className="font-semibold">{order.date}</span>
                    </p>
                </div>
            </div>

            {/* Search Section */}
            <Card className="mb-6">
                <h2 className="text-xl font-bold mb-4">🔍 Buscador Integral de Productos</h2>
                <AutoComplete
                    options={searchOptions}
                    onSearch={handleSearch}
                    onSelect={handleSelectProduct}
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Buscar producto por SKU, nombre, código de barras..."
                    size="large"
                    style={{ width: '100%' }}
                    className="mb-4"
                />

                {selectedProduct && (
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h3 className="text-lg font-bold">{selectedProduct.name}</h3>
                                <p className="text-gray-600">SKU: {selectedProduct.sku} | Proveedor: {selectedProduct.supplier_name}</p>
                            </div>
                            <Button
                                icon={<CopyOutlined />}
                                onClick={handleCloneProduct}
                            >
                                Crear Copia
                            </Button>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <label className="block text-sm font-semibold mb-1">Cantidad</label>
                                <InputNumber
                                    value={quantity}
                                    onChange={setQuantity}
                                    min={1}
                                    size="large"
                                    style={{ width: '100%' }}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1">Costo Unitario</label>
                                <InputNumber
                                    value={unitCost}
                                    onChange={setUnitCost}
                                    min={0}
                                    prefix="$"
                                    size="large"
                                    style={{ width: '100%' }}
                                />
                            </div>
                            <div className="flex items-end">
                                <Button
                                    type="primary"
                                    size="large"
                                    block
                                    onClick={handleAddToOrder}
                                >
                                    Agregar al Pedido
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {!selectedProduct && searchQuery.length >= 2 && searchOptions.length === 0 && !searching && (
                    <div className="text-center py-8">
                        <p className="text-gray-600 mb-4">No se encontró el producto</p>
                        <Button
                            type="dashed"
                            icon={<PlusOutlined />}
                            onClick={handleCreateNewProduct}
                            size="large"
                        >
                            Crear Nuevo Producto
                        </Button>
                    </div>
                )}
            </Card>

            {/* Items Grid */}
            <Card>
                <h2 className="text-xl font-bold mb-4">Productos en este Pedido</h2>
                <Table
                    columns={columns}
                    dataSource={items}
                    rowKey="id"
                    pagination={false}
                    summary={() => (
                        <Table.Summary fixed>
                            <Table.Summary.Row>
                                <Table.Summary.Cell index={0} colSpan={4}>
                                    <span className="font-bold text-lg">TOTAL</span>
                                </Table.Summary.Cell>
                                <Table.Summary.Cell index={1}>
                                    <span className="font-bold text-xl text-green-600">$ {total.toLocaleString()}</span>
                                </Table.Summary.Cell>
                                <Table.Summary.Cell index={2} />
                            </Table.Summary.Row>
                        </Table.Summary>
                    )}
                />
            </Card>

            {/* Product Modal */}
            <ProductFormModal
                visible={isProductModalVisible}
                onCancel={() => setIsProductModalVisible(false)}
                onSave={handleSaveProduct}
                product={editingProduct}
                categories={categories}
                suppliers={suppliers}
            />
        </div>
    );
};

export default OrderDetail;
