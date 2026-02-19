import React, { useState, useEffect, useCallback } from 'react';
import { AutoComplete, Button, Card, InputNumber, message, Spin, Empty, Upload, Modal, Input, Popconfirm } from 'antd';
import { PrinterOutlined, BarcodeOutlined, CheckCircleOutlined, FileTextOutlined, UploadOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons';
import axios from 'axios';

const QuickPrint = () => {
    const [templates, setTemplates] = useState([]);
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const [sku, setSku] = useState('');
    const [product, setProduct] = useState(null);
    const [quantity, setQuantity] = useState(1);
    const [loading, setLoading] = useState(false);
    const [printing, setPrinting] = useState(false);
    const [searching, setSearching] = useState(false);
    const [searchSuggestions, setSearchSuggestions] = useState([]);
    const [renameModalVisible, setRenameModalVisible] = useState(false);
    const [templateToRename, setTemplateToRename] = useState(null);
    const [newTemplateName, setNewTemplateName] = useState('');

    const API_URL = 'http://localhost:3001/api';

    // Load templates on mount
    useEffect(() => {
        loadTemplates();
        console.log("test")
    }, []);

    const loadTemplates = async () => {
        try {
            const res = await axios.get(`${API_URL}/templates`);
            setTemplates(res.data);

            if (res.data.length > 0 && !selectedTemplate) {
                // Auto-select first template
                handleTemplateChange(res.data[0]);
            }
        } catch (error) {
            console.error('Error loading templates:', error);
            message.error('Error al cargar plantillas');
        }
    };

    const handleTemplateChange = async (filename) => {
        try {
            setLoading(true);
            await axios.post(`${API_URL}/templates/activate`, { filename });
            setSelectedTemplate(filename);
            message.success(`Plantilla "${filename}" activada`);
        } catch (error) {
            console.error('Error activating template:', error);
            message.error('Error al activar plantilla');
        } finally {
            setLoading(false);
        }
    };

    const handleUploadTemplate = async (file) => {
        try {
            const formData = new FormData();
            formData.append('template', file);

            await axios.post(`${API_URL}/templates/upload`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            message.success(`Plantilla "${file.name}" cargada`);
            loadTemplates();
        } catch (error) {
            console.error('Error uploading template:', error);
            message.error('Error al cargar plantilla');
        }
        return false; // Prevent default upload behavior
    };

    const handleDeleteTemplate = async (filename) => {
        try {
            await axios.delete(`${API_URL}/templates/${filename}`);
            message.success(`Plantilla "${filename}" eliminada`);

            if (selectedTemplate === filename) {
                setSelectedTemplate(null);
            }

            loadTemplates();
        } catch (error) {
            console.error('Error deleting template:', error);
            message.error('Error al eliminar plantilla');
        }
    };

    const handleRenameTemplate = async () => {
        try {
            if (!newTemplateName) {
                message.warning('Ingresa un nombre');
                return;
            }

            await axios.put(`${API_URL}/templates/${templateToRename}/rename`, {
                newName: newTemplateName
            });

            message.success('Plantilla renombrada');
            setRenameModalVisible(false);
            setTemplateToRename(null);
            setNewTemplateName('');
            loadTemplates();
        } catch (error) {
            console.error('Error renaming template:', error);
            message.error('Error al renombrar plantilla');
        }
    };

    const openRenameModal = (template) => {
        setTemplateToRename(template);
        setNewTemplateName(template.replace('.btw', ''));
        setRenameModalVisible(true);
    };

    // Search for product suggestions
    const handleSearchChange = useCallback(async (value) => {
        setSku(value);

        if (!value || value.trim() === '') {
            setSearchSuggestions([]);
            setProduct(null);
            return;
        }

        try {
            const res = await axios.get(`${API_URL}/products/search?q=${value}`);

            const suggestions = res.data.slice(0, 10).map(p => ({
                value: p.sku || p.barcode,
                label: (
                    <div className="flex justify-between items-center">
                        <div>
                            <div className="font-bold text-sm">{p.name}</div>
                            <div className="text-xs text-gray-500">{p.sku || p.barcode}</div>
                        </div>
                        <div className="text-green-600 font-bold">${p.price?.toLocaleString()}</div>
                    </div>
                ),
                product: p
            }));

            setSearchSuggestions(suggestions);
        } catch (error) {
            console.error('Error searching:', error);
        }
    }, [API_URL]);

    const handleSelectSuggestion = (value, option) => {
        if (option && option.product) {
            setProduct(option.product);
            setSku(value);
            message.success('Producto seleccionado');
        }
    };

    const handlePrint = async () => {
        if (!product) {
            message.warning('Selecciona un producto primero');
            return;
        }

        if (!selectedTemplate) {
            message.warning('Selecciona una plantilla primero');
            return;
        }

        setPrinting(true);
        try {
            await axios.post(`${API_URL}/print/single`, {
                sku: product.sku || product.barcode,
                quantity: quantity
            });

            message.success(`✅ Imprimiendo ${quantity} etiqueta(s)...`);

            // Clear for next scan
            setSku('');
            setProduct(null);
            setQuantity(1);
            setSearchSuggestions([]);

            // Re-focus input
            setTimeout(() => {
                document.getElementById('sku-input')?.focus();
            }, 100);
        } catch (error) {
            console.error('Error printing:', error);
            message.error('Error al imprimir');
        } finally {
            setPrinting(false);
        }
    };

    return (
        <div className="h-full flex flex-col p-6 overflow-auto">
            {/* Header */}
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
                    <PrinterOutlined className="text-indigo-600" />
                    IMPRESIÓN RÁPIDA
                </h1>
                <p className="text-gray-500 mt-2">Escanea productos para imprimir etiquetas al instante</p>
            </div>

            {/* Template Manager */}
            <Card className="mb-6 shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <FileTextOutlined className="text-2xl text-purple-600" />
                    <div className="flex-1">
                        <label className="block text-sm font-bold text-gray-700 mb-2">
                            Gestión de Plantillas
                        </label>
                        <div className="flex gap-2">
                            <AutoComplete
                                value={selectedTemplate}
                                onChange={handleTemplateChange}
                                placeholder="Selecciona una plantilla..."
                                className="flex-1"
                                size="large"
                                options={templates.map(t => ({ value: t, label: t }))}
                            />
                            <Upload
                                accept=".btw"
                                beforeUpload={handleUploadTemplate}
                                showUploadList={false}
                            >
                                <Button icon={<UploadOutlined />} size="large">
                                    Cargar
                                </Button>
                            </Upload>
                            {selectedTemplate && (
                                <>
                                    <Button
                                        icon={<EditOutlined />}
                                        size="large"
                                        onClick={() => openRenameModal(selectedTemplate)}
                                    >
                                        Renombrar
                                    </Button>
                                    <Popconfirm
                                        title="¿Eliminar plantilla?"
                                        onConfirm={() => handleDeleteTemplate(selectedTemplate)}
                                        okText="Sí"
                                        cancelText="No"
                                    >
                                        <Button
                                            icon={<DeleteOutlined />}
                                            danger
                                            size="large"
                                        >
                                            Eliminar
                                        </Button>
                                    </Popconfirm>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </Card>

            {/* Scanner Section */}
            <div className="flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto w-full">
                <div className="w-full">
                    <Card className="shadow-lg border-2 border-blue-100 bg-gradient-to-br from-blue-50 to-white">
                        <div className="text-center mb-6">
                            <BarcodeOutlined className="text-6xl text-blue-600 mb-4" />
                            <h2 className="text-2xl font-bold text-gray-800">Escanear Producto</h2>
                        </div>

                        <AutoComplete
                            id="sku-input"
                            value={sku}
                            onChange={handleSearchChange}
                            onSelect={handleSelectSuggestion}
                            options={searchSuggestions}
                            placeholder="Escribe para buscar producto..."
                            size="large"
                            className="mb-4"
                            autoFocus
                            disabled={printing}
                            allowClear
                        >
                            <Input
                                prefix={<BarcodeOutlined />}
                                className="text-xl"
                            />
                        </AutoComplete>
                    </Card>

                    {/* Product Preview */}
                    {product && (
                        <Card className="mt-6 shadow-lg border-2 border-green-100 bg-gradient-to-br from-green-50 to-white">
                            <div className="text-center mb-4">
                                <CheckCircleOutlined className="text-4xl text-green-600 mb-2" />
                                <h3 className="text-xl font-bold text-green-800">Producto Seleccionado</h3>
                            </div>

                            <div className="space-y-3 mb-6">
                                {/* Nombre del Producto */}
                                <div className="bg-white p-4 rounded-lg shadow-sm">
                                    <span className="text-xs text-gray-500 block uppercase font-bold">Nombre</span>
                                    <span className="text-lg font-bold text-gray-800">{product.name}</span>
                                </div>

                                {/* SKU y Código de Barras */}
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="bg-white p-3 rounded-lg shadow-sm">
                                        <span className="text-xs text-gray-500 block uppercase font-bold">SKU</span>
                                        <span className="text-sm font-bold text-gray-800">{product.sku || '-'}</span>
                                    </div>
                                    <div className="bg-white p-3 rounded-lg shadow-sm">
                                        <span className="text-xs text-gray-500 block uppercase font-bold">Código Barras</span>
                                        <span className="text-sm font-bold text-gray-800">{product.barcode || '-'}</span>
                                    </div>
                                </div>

                                {/* Precio, Costo y Margen */}
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="bg-gradient-to-br from-green-50 to-white p-3 rounded-lg shadow-sm border border-green-200">
                                        <span className="text-xs text-gray-500 block uppercase font-bold">Precio</span>
                                        <span className="text-lg font-bold text-green-600">${product.price?.toLocaleString()}</span>
                                    </div>
                                    <div className="bg-white p-3 rounded-lg shadow-sm">
                                        <span className="text-xs text-gray-500 block uppercase font-bold">Costo</span>
                                        <span className="text-sm font-bold text-orange-600">${product.cost?.toLocaleString() || '0'}</span>
                                    </div>
                                    <div className="bg-white p-3 rounded-lg shadow-sm">
                                        <span className="text-xs text-gray-500 block uppercase font-bold">Margen</span>
                                        <span className="text-sm font-bold text-blue-600">{product.margin?.toFixed(1) || '0'}%</span>
                                    </div>
                                </div>

                                {/* Stock y Categoría */}
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="bg-white p-3 rounded-lg shadow-sm">
                                        <span className="text-xs text-gray-500 block uppercase font-bold">Stock</span>
                                        <span className="text-sm font-bold text-indigo-600">{product.stock || 0} unidades</span>
                                    </div>
                                    <div className="bg-white p-3 rounded-lg shadow-sm">
                                        <span className="text-xs text-gray-500 block uppercase font-bold">Categoría</span>
                                        <span className="text-sm font-bold text-purple-600">{product.category || 'Sin categoría'}</span>
                                    </div>
                                </div>

                                {/* Proveedor */}
                                {product.supplier_name && (
                                    <div className="bg-white p-3 rounded-lg shadow-sm">
                                        <span className="text-xs text-gray-500 block uppercase font-bold">Proveedor</span>
                                        <span className="text-sm font-bold text-gray-800">{product.supplier_name}</span>
                                    </div>
                                )}

                                {/* Descuento */}
                                {product.discount > 0 && (
                                    <div className="bg-red-50 p-3 rounded-lg shadow-sm border border-red-200">
                                        <span className="text-xs text-gray-500 block uppercase font-bold">Descuento</span>
                                        <span className="text-sm font-bold text-red-600">{product.discount}%</span>
                                    </div>
                                )}

                                {/* Precio Referencia y Promo */}
                                {(product.ref_price > 0 || product.promo_price > 0) && (
                                    <div className="grid grid-cols-2 gap-3">
                                        {product.ref_price > 0 && (
                                            <div className="bg-white p-3 rounded-lg shadow-sm">
                                                <span className="text-xs text-gray-500 block uppercase font-bold">Precio Ref.</span>
                                                <span className="text-sm font-bold text-gray-600">${product.ref_price?.toLocaleString()}</span>
                                            </div>
                                        )}
                                        {product.promo_price > 0 && (
                                            <div className="bg-yellow-50 p-3 rounded-lg shadow-sm border border-yellow-200">
                                                <span className="text-xs text-gray-500 block uppercase font-bold">Precio Promo</span>
                                                <span className="text-sm font-bold text-yellow-700">${product.promo_price?.toLocaleString()}</span>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* PPUM Info */}
                                {product.ppum_enabled && (
                                    <div className="bg-blue-50 p-3 rounded-lg shadow-sm border border-blue-200">
                                        <span className="text-xs text-gray-500 block uppercase font-bold mb-2">Precio por Unidad de Medida</span>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <span className="text-xs text-gray-500">Medida PQ:</span>
                                                <span className="text-sm font-bold text-blue-700 ml-1">{product.measure_pq} {product.unit_measure}</span>
                                            </div>
                                            <div>
                                                <span className="text-xs text-gray-500">PPUM:</span>
                                                <span className="text-sm font-bold text-blue-700 ml-1">${product.ppum_price}/{product.unit_ppum}</span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Descripción */}
                                {product.description && (
                                    <div className="bg-gray-50 p-3 rounded-lg shadow-sm">
                                        <span className="text-xs text-gray-500 block uppercase font-bold mb-1">Descripción</span>
                                        <span className="text-sm text-gray-700">{product.description}</span>
                                    </div>
                                )}

                                {/* Divider */}
                                <div className="border-t border-gray-200 my-4"></div>

                                {/* Cantidad de Etiquetas */}
                                <div className="bg-white p-4 rounded-lg shadow-sm">
                                    <label className="text-sm font-bold text-gray-700 block mb-2">
                                        Cantidad de Etiquetas a Imprimir
                                    </label>
                                    <InputNumber
                                        min={1}
                                        value={quantity}
                                        onChange={setQuantity}
                                        size="large"
                                        className="w-full"
                                    />
                                </div>
                            </div>

                            <Button
                                type="primary"
                                size="large"
                                icon={<PrinterOutlined />}
                                onClick={handlePrint}
                                loading={printing}
                                block
                                className="bg-green-600 hover:bg-green-700 h-16 text-xl font-bold"
                            >
                                IMPRIMIR {quantity} ETIQUETA{quantity > 1 ? 'S' : ''}
                            </Button>
                        </Card>
                    )}

                    {/* No Product State */}
                    {!product && sku && searchSuggestions.length === 0 && (
                        <Card className="mt-6 shadow-sm">
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description="No se encontraron productos"
                            />
                        </Card>
                    )}
                </div>
            </div>

            {/* Rename Modal */}
            <Modal
                title="Renombrar Plantilla"
                open={renameModalVisible}
                onOk={handleRenameTemplate}
                onCancel={() => {
                    setRenameModalVisible(false);
                    setTemplateToRename(null);
                    setNewTemplateName('');
                }}
                okText="Renombrar"
                cancelText="Cancelar"
            >
                <Input
                    placeholder="Nuevo nombre (sin extensión)"
                    value={newTemplateName}
                    onChange={(e) => setNewTemplateName(e.target.value)}
                    suffix=".btw"
                    size="large"
                    onPressEnter={handleRenameTemplate}
                />
            </Modal>
        </div>
    );
};

export default QuickPrint;
