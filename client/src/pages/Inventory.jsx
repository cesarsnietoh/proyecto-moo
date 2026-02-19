import React, { useState, useEffect, useRef } from 'react';
import { Table, Button, Input, Space, message, Modal, Form, InputNumber, Select, DatePicker, Radio, Typography } from 'antd';
import {
    SearchOutlined,
    FileTextOutlined,
    DeleteOutlined,
    EditOutlined,
    PlusOutlined,
    FilterFilled,
    PrinterOutlined,
    ExportOutlined
} from '@ant-design/icons';
import axios from 'axios';
import moment from 'moment';
import ProductFormModal from '../components/ProductFormModal';
import Highlighter from 'react-highlight-words'; // You might need to install this, or implement simple highlighting

const { Option } = Select;
const { Text } = Typography;

const Inventory = () => {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(false);

    // Filter State
    const [searchText, setSearchText] = useState('');
    const [searchedColumn, setSearchedColumn] = useState('');
    const searchInput = useRef(null);

    // Selection State
    const [selectedRowKeys, setSelectedRowKeys] = useState([]);

    // Modal States
    const [isModalVisible, setIsModalVisible] = useState(false);

    // Stock Modal Removed as per request? "Eliminar botones o campos referentes a 'Ajustar Stock' (se manejará en otro módulo)."
    // The user said "Quitar definitivamente los botones de acción rápida de 'Entrada/Salida de Stock' de esta vista."
    // So we keep the modal code just in case or remove it? Let's keep the modal code hidden/unused for now to avoid breaking if referenced, 
    // or just remove the buttons from columns. I will remove the buttons.

    const [form] = Form.useForm();
    const [editingProduct, setEditingProduct] = useState(null);

    const API_URL = 'http://localhost:3001/api/products';
    const SUPPLIERS_API = 'http://localhost:3001/api/suppliers';
    const CATEGORIES_API = 'http://localhost:3001/api/categories';
    const MOVEMENTS_API = 'http://localhost:3001/api/movements'; // Kept for reference but buttons removed

    useEffect(() => {
        fetchProducts();
        fetchCategories();
        fetchSuppliers();
    }, []);

    const fetchCategories = async () => {
        try {
            const res = await axios.get(CATEGORIES_API);
            setCategories(res.data);
        } catch (error) {
            console.error('Error loading categories');
        }
    };

    const fetchSuppliers = async () => {
        try {
            const res = await axios.get(SUPPLIERS_API);
            setSuppliers(res.data);
        } catch (error) {
            console.error('Error loading suppliers');
        }
    };

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const res = await axios.get(API_URL); // Load ALL for client-side filtering or implement server-side
            setProducts(res.data);
        } catch (error) {
            message.error('Error al cargar productos');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (values) => {
        try {
            if (editingProduct) {
                await axios.put(`${API_URL}/${editingProduct.id}`, values);
                message.success('Guardado');
            } else {
                await axios.post(API_URL, values);
                message.success('Creado');
            }
            setIsModalVisible(false);
            setEditingProduct(null);
            fetchProducts();
        } catch (error) {
            message.error('Error al guardar');
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('¿Eliminar producto?')) {
            try {
                await axios.delete(`${API_URL}/${id}`);
                fetchProducts();
            } catch (error) {
                message.error('Error al borrar');
            }
        }
    };

    const handleBulkDelete = () => {
        Modal.confirm({
            title: `¿Eliminar ${selectedRowKeys.length} productos seleccionados?`,
            content: 'Esta acción no se puede deshacer.',
            okText: 'Sí, Eliminar Todo',
            okType: 'danger',
            cancelText: 'Cancelar',
            onOk: async () => {
                try {
                    // Execute delete for each (or implemented bulk API if available)
                    // For now, loop delete
                    await Promise.all(selectedRowKeys.map(id => axios.delete(`${API_URL}/${id}`)));
                    message.success(`${selectedRowKeys.length} productos eliminados.`);
                    setSelectedRowKeys([]);
                    fetchProducts();
                } catch (error) {
                    message.error('Error al eliminar algunos productos.');
                }
            }
        });
    };

    // --- INLINE EDITING ---
    const handlePriceUpdate = async (record, newPrice) => {
        if (newPrice === record.price) return; // No change
        try {
            await axios.put(`${API_URL}/${record.id}`, { ...record, price: newPrice });
            message.success('Precio actualizado');
            fetchProducts(); // Refresh to ensure sync
        } catch (error) {
            message.error('Error al actualizar precio');
        }
    };

    const EditablePriceCell = ({ value, record }) => {
        const [editing, setEditing] = useState(false);
        const [price, setPrice] = useState(value);
        const inputRef = useRef(null);

        useEffect(() => {
            if (editing) {
                inputRef.current?.focus();
            }
        }, [editing]);

        const save = () => {
            setEditing(false);
            handlePriceUpdate(record, price);
        };

        if (editing) {
            return (
                <InputNumber
                    ref={inputRef}
                    value={price}
                    onChange={setPrice}
                    onBlur={save}
                    onPressEnter={save}
                    formatter={value => `$ ${value}`}
                    parser={value => value.replace(/\$\s?|(,*)/g, '')}
                />
            );
        }

        return (
            <div
                className="cursor-pointer hover:bg-gray-100 p-1 rounded border border-transparent hover:border-gray-200 transition-colors"
                onClick={() => setEditing(true)}
            >
                <span className="text-gray-700 font-bold">$ {value}</span>
            </div>
        );
    };

    // --- FILTERS LOGIC ---
    const getColumnSearchProps = (dataIndex, title) => ({
        filterDropdown: ({ setSelectedKeys, selectedKeys, confirm, clearFilters }) => (
            <div style={{ padding: 8 }}>
                <Input
                    ref={searchInput}
                    placeholder={`Buscar ${title}`}
                    value={selectedKeys[0]}
                    onChange={e => setSelectedKeys(e.target.value ? [e.target.value] : [])}
                    onPressEnter={() => handleSearch(selectedKeys, confirm, dataIndex)}
                    style={{ marginBottom: 8, display: 'block' }}
                />
                <Space>
                    <Button
                        type="primary"
                        onClick={() => handleSearch(selectedKeys, confirm, dataIndex)}
                        icon={<SearchOutlined />}
                        size="small"
                        style={{ width: 90 }}
                    >
                        Buscar
                    </Button>
                    <Button onClick={() => handleReset(clearFilters)} size="small" style={{ width: 90 }}>
                        Reset
                    </Button>
                </Space>
            </div>
        ),
        filterIcon: filtered => <SearchOutlined style={{ color: filtered ? '#1890ff' : undefined }} />,
        onFilter: (value, record) =>
            record[dataIndex]
                ? record[dataIndex].toString().toLowerCase().includes(value.toLowerCase())
                : '',
        onFilterDropdownOpenChange: visible => {
            if (visible) {
                setTimeout(() => searchInput.current?.select(), 100);
            }
        },
        render: text =>
            searchedColumn === dataIndex ? (
                <Highlighter
                    highlightStyle={{ backgroundColor: '#ffc069', padding: 0 }}
                    searchWords={[searchText]}
                    autoEscape
                    textToHighlight={text ? text.toString() : ''}
                />
            ) : (
                text
            ),
    });

    const handleSearch = (selectedKeys, confirm, dataIndex) => {
        confirm();
        setSearchText(selectedKeys[0]);
        setSearchedColumn(dataIndex);
    };

    const handleReset = (clearFilters) => {
        clearFilters();
        setSearchText('');
    };

    // --- EXPORT LOGIC ---
    const handleSmartExport = () => {
        const exportData = (ids) => {
            const dataToExport = products.filter(p => ids.includes(p.id));
            const csvContent = "data:text/csv;charset=utf-8," +
                "ID,SKU,C_BARRAS,NOMBRE,PRECIO,COSTO,STOCK,CATEGORIA,PROVEEDOR\n" +
                dataToExport.map(p =>
                    `${p.id},${p.sku || ''},${p.barcode || ''},"${p.name}",${p.price},${p.cost},${p.stock},"${p.category || ''}","${getSupplierName(p.supplier_id)}"`
                ).join("\n");

            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", `inventario_demoo_${moment().format('YYYYMMDD_HHmm')}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            message.success(`${dataToExport.length} productos exportados.`);
        };

        if (selectedRowKeys.length > 0) {
            exportData(selectedRowKeys);
        } else {
            Modal.confirm({
                title: 'Exportar Inventario',
                content: '¿Desea exportar TODO el inventario?',
                onOk: () => exportData(products.map(p => p.id))
            });
        }
    };

    const getSupplierName = (id) => {
        const s = suppliers.find(sup => sup.id === id);
        return s ? s.name : '-';
    };

    // --- COLUMNS ---
    const columns = [
        {
            title: 'SKU',
            dataIndex: 'sku',
            key: 'sku',
            width: 120,
            ...getColumnSearchProps('sku', 'SKU'),
            render: (text) => <span className="text-gray-600 font-medium font-mono text-xs">{text || '---'}</span>
        },
        {
            title: 'NOMBRE PRODUCTO',
            dataIndex: 'name',
            key: 'name',
            width: 250,
            ...getColumnSearchProps('name', 'Nombre'),
            render: (text) => <span className="text-gray-800 font-bold">{text}</span>
        },
        {
            title: 'CATEGORÍA',
            dataIndex: 'category',
            key: 'category',
            width: 150,
            ...getColumnSearchProps('category', 'Categoría'),
            render: (text) => <span className="text-gray-600 uppercase text-xs font-semibold bg-gray-100 px-2 py-1 rounded">{text || 'GENERAL'}</span>
        },
        {
            title: 'PROVEEDOR',
            dataIndex: 'supplier_id',
            key: 'supplier',
            width: 150,
            render: (id) => <span className="text-blue-600 text-xs font-semibold">{getSupplierName(id)}</span>,
            // Filter by supplier name needs custom logic since we display name but have ID in data
            // Implementing simplistic string match on rendered value is tricky with standard props. 
            // We can map supplier name into product object for easier filtering or skip specific filter for now.
            // Let's rely on global search or map it.
        },
        {
            title: '$ VENTA (EDIT)',
            dataIndex: 'price',
            key: 'price',
            width: 140,
            render: (val, record) => <EditablePriceCell value={val} record={record} />
        },
        {
            title: '$ COSTO',
            dataIndex: 'cost',
            key: 'cost',
            width: 100,
            render: (val) => <span className="text-gray-400 text-xs">$ {val || 0}</span>
        },
        {
            title: 'ACCIONES',
            key: 'actions',
            width: 100,
            fixed: 'right',
            render: (_, record) => (
                <Space size="small">
                    <Button
                        icon={<EditOutlined />}
                        size="small"
                        className="text-blue-500 border-blue-200 hover:bg-blue-50"
                        onClick={() => {
                            setEditingProduct(record);
                            setIsModalVisible(true);
                        }}
                    />
                    <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        size="small"
                        onClick={() => handleDelete(record.id)}
                    />
                </Space>
            )
        }
    ];

    const rowSelection = {
        selectedRowKeys,
        onChange: (keys) => setSelectedRowKeys(keys),
    };

    return (
        <div className="flex flex-col h-full bg-transparent">
            {/* --- Header --- */}
            <div className="px-8 py-6 flex justify-between items-center bg-white/50 backdrop-blur-sm border-b border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="w-1.5 h-8 bg-blue-600 rounded-full shadow-sm"></div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800 tracking-tight leading-none">Productos</h1>
                        <p className="text-xs text-gray-500 font-medium mt-1">
                            {products.length} Items &bull; {selectedRowKeys.length > 0 ? <span className="text-blue-600 font-bold">{selectedRowKeys.length} Seleccionados</span> : 'Gestión General'}
                        </p>
                    </div>
                </div>

                {/* Actions Group */}
                <div className="flex items-center gap-3">
                    {selectedRowKeys.length > 0 && (
                        <Button
                            danger
                            type="primary"
                            icon={<DeleteOutlined />}
                            onClick={handleBulkDelete}
                            className="mr-2"
                        >
                            Eliminar ({selectedRowKeys.length})
                        </Button>
                    )}

                    <div className="w-px h-8 bg-gray-300 mx-2"></div>

                    <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={() => {
                            setEditingProduct(null);
                            setIsModalVisible(true);
                        }}
                        size="large"
                        className="h-11 px-6 font-semibold shadow-blue-200 shadow-lg bg-blue-600 hover:bg-blue-700 border-none"
                    >
                        NUEVO
                    </Button>
                </div>
            </div>

            {/* --- Table --- */}
            <div className="flex-1 overflow-auto px-8 py-4">
                <Table
                    columns={columns}
                    dataSource={products}
                    rowKey="id"
                    loading={loading}
                    pagination={{
                        pageSize: 50,
                        showSizeChanger: true,
                        pageSizeOptions: ['10', '25', '50', '100', '200', '500'],
                        showTotal: (total, range) => `${range[0]}-${range[1]} de ${total} productos`
                    }}
                    size="middle"
                    className="custom-table bg-white rounded-xl shadow-sm"
                    rowSelection={rowSelection}
                />
            </div>

            {/* --- Footer & Import --- */}
            <div className="px-8 pb-8 pt-4 flex gap-4 justify-end border-t border-gray-100 mt-auto bg-white/50">
                <Button
                    icon={<ExportOutlined />}
                    onClick={handleSmartExport}
                    className="h-10 text-gray-700 border-gray-300 hover:border-blue-400 hover:text-blue-600"
                >
                    {selectedRowKeys.length > 0 ? `Exportar Seleccionados (${selectedRowKeys.length})` : 'Exportar Inventario'}
                </Button>

                <div className="relative">
                    <input
                        type="file"
                        accept=".csv"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        onChange={async (e) => {
                            const file = e.target.files[0];
                            if (!file) return;

                            const formData = new FormData();
                            formData.append('file', file);

                            try {
                                message.loading({ content: 'Importando productos...', key: 'import' });
                                await axios.post(`${API_URL}/import`, formData, {
                                    headers: { 'Content-Type': 'multipart/form-data' }
                                });
                                message.success({ content: '¡Importación completada!', key: 'import' });
                                fetchProducts();
                            } catch (error) {
                                console.error(error);
                                message.error({ content: 'Error al importar CSV', key: 'import' });
                            }
                        }}
                    />
                    <Button className="h-10 bg-white border border-gray-300 text-gray-700 font-semibold hover:border-gray-400">
                        <span>📥</span> Importar CSV
                    </Button>
                </div>
            </div>

            {/* --- Product Modal --- */}
            <ProductFormModal
                visible={isModalVisible}
                onCancel={() => setIsModalVisible(false)}
                onSave={handleSave}
                editingProduct={editingProduct}
                categories={categories}
                suppliers={suppliers}
            />
        </div>
    );
};

export default Inventory;
