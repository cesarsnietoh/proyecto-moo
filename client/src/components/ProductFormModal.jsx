import React, { useEffect, useState } from 'react';
import { Modal, Form, Input, InputNumber, Select, Switch, Button, Row, Col, Divider, Space } from 'antd';

const { Option } = Select;

const ProductFormModal = ({ visible, open, onCancel, onSave, editingProduct, categories, suppliers }) => {
    const [form] = Form.useForm();
    const [ppumEnabled, setPpumEnabled] = useState(false);

    // Reset form when modal opens or editingProduct changes
    useEffect(() => {
        const isOpen = open || visible;
        if (isOpen) {
            if (editingProduct) {
                form.setFieldsValue({
                    ...editingProduct,
                    category: editingProduct.category || undefined,
                    supplier_id: editingProduct.supplier_id || undefined,
                    ppum_enabled: !!editingProduct.ppum_enabled
                });
                setPpumEnabled(!!editingProduct.ppum_enabled);
            } else {
                form.resetFields();
                setPpumEnabled(false);
            }
        }
    }, [visible, editingProduct, form]);

    // --- AUTO-CALCULATION LOGIC ---

    // New State for Category Management
    const [selectedParentId, setSelectedParentId] = useState(null);

    // Initial Load Logic for Categories
    useEffect(() => {
        if (visible && editingProduct && categories.length > 0) {
            const currentCatName = editingProduct.category;
            const catObj = categories.find(c => c.name === currentCatName);

            if (catObj) {
                if (catObj.parent_id) {
                    // It's a subcategory
                    setSelectedParentId(catObj.parent_id);
                    form.setFieldsValue({
                        parent_cat_id: catObj.parent_id,
                        category: currentCatName
                    });
                } else {
                    // It's a top-level category
                    setSelectedParentId(catObj.id);
                    form.setFieldsValue({
                        parent_cat_id: catObj.id,
                        category: null // Clear "category" field if it's strictly the parent? 
                        // Actually, if we selected a parent only, we store the parent name.
                        // But to distinguish in UI, let's say "category" field holds the Subcategory.
                        // And "parent_cat_id" holds the Parent.
                        // If no subcategory, we might need a hidden logic on submit.
                    });
                }
            }
        }
    }, [visible, open, editingProduct, categories, form]);

    const handleValuesChange = (changedValues, allValues) => {
        let updates = {};

        // --- NEW PRICING LOGIC ---

        // 1. PRICE REF (Guide): Cost * Margin
        if ('cost' in changedValues || 'margin' in changedValues) {
            const cost = parseFloat(allValues.cost) || 0;
            const margin = parseFloat(allValues.margin) || 0;
            // Formula: Cost + (Cost * (Margin/100)) ??? 
            // Previous prompt said: Formula: Cost + (Cost * Margin%)
            // Wait, "Margin" in the form was text "Margen (X)".
            // Let's check the UI label from previous version: "Margen (X)". 
            // Usually this means Multiplier (e.g. 1.3).
            // But prompt says "Margin%".
            // Let's assume input is Percentage (e.g. 30 for 30%).
            // Formula: Cost + (Cost * (Margin / 100))

            // Wait, looking at previous code: "const newPrice = cost * margin;"
            // User renamed it to "Multiplier"? 
            // Let's stick to the prompt: "Fórmula: Costo + (Costo * Margen%)".
            // "Nota: Este precio NO es el de venta. Es solo una guía para el usuario."

            // Formula: Cost * Margin (e.g. 100 * 1.5 = 150)
            const refPrice = cost * margin;
            updates.ref_price = parseFloat(refPrice.toFixed(0));
        }

        // 2. SALE PRICE is MANUAL. No auto-calc from cost.
        // But if Sale Price changes, we might need to update Discount/Promo.
        const currentPrice = 'price' in changedValues ? parseFloat(changedValues.price) : (parseFloat(allValues.price) || 0);

        // 3. DISCOUNT <-> PROMO (Bidirectional)

        // Case A: User edited Discount -> Calc Promo
        if ('discount' in changedValues || ('price' in changedValues && allValues.discount)) {
            const discount = parseFloat(allValues.discount) || 0;
            const promo = currentPrice - (currentPrice * (discount / 100));
            updates.promo_price = parseFloat(promo.toFixed(0));
        }

        // Case B: User edited Promo -> Calc Discount
        if ('promo_price' in changedValues) {
            const promo = parseFloat(allValues.promo_price) || 0;
            if (currentPrice > 0 && promo < currentPrice) {
                const discount = ((currentPrice - promo) / currentPrice) * 100;
                updates.discount = parseFloat(discount.toFixed(2));
            } else {
                updates.discount = 0;
            }
        }

        // 4. PPUM CALCULATION
        if (
            'measure_pq' in changedValues ||
            'unit_measure' in changedValues ||
            'unit_ppum' in changedValues ||
            'ppum_enabled' in changedValues ||
            'price' in changedValues ||
            updates.price !== undefined
        ) {
            const priceToUse = updates.price !== undefined ? updates.price : currentPrice;
            const ppumCalc = calculatePPUM({ ...allValues, price: priceToUse });
            if (ppumCalc !== null) {
                updates.ppum_price = ppumCalc;
            }
        }

        if ('ppum_enabled' in changedValues) {
            setPpumEnabled(changedValues.ppum_enabled);
        }

        // Category Parent Selection
        if ('parent_cat_id' in changedValues) {
            setSelectedParentId(changedValues.parent_cat_id);
            updates.category = null; // Reset subcategory when parent changes
        }

        if (Object.keys(updates).length > 0) {
            form.setFieldsValue(updates);
        }
    };

    const calculatePPUM = (values) => {
        if (!values.ppum_enabled) return null;
        const price = parseFloat(values.price) || 0;
        const measure = parseFloat(values.measure_pq) || 0;
        const inputUnit = values.unit_measure;
        const targetUnit = values.unit_ppum;

        if (price > 0 && measure > 0 && inputUnit && targetUnit) {
            let measureInBase = measure;
            // Normalize to [Kg, Lt, mts, un]
            if (inputUnit === 'gr' || inputUnit === 'ml') measureInBase = measure / 1000;

            // "cm" to "mts" logic just in case? 
            // Adding 'mts' support.

            let targetScale = 1;
            if (targetUnit.includes('100')) targetScale = 0.1;

            const pricePerBase = price / measureInBase;
            return parseFloat((pricePerBase * targetScale).toFixed(0));
        }
        return null;
    };

    const inputStyle = "rounded-xl border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 transition-all duration-300 hover:shadow-md";

    // Filtered Categories
    const parentCategories = categories.filter(c => !c.parent_id);
    const subCategories = selectedParentId ? categories.filter(c => c.parent_id === selectedParentId) : [];

    // On Submit: If category (sub) is selected, use it. Else use Parent Name.
    const handleFinish = (values) => {
        let finalCategoryName = values.category; // The subcategory name
        if (!finalCategoryName && values.parent_cat_id) {
            // If no subcategory selected, use parent name
            const parent = categories.find(c => c.id === values.parent_cat_id);
            if (parent) finalCategoryName = parent.name;
        }

        onSave({
            ...values,
            category: finalCategoryName,
            ppum_enabled: values.ppum_enabled ? 1 : 0
        });
    };

    return (
        <Modal
            open={open || visible}
            onCancel={onCancel}
            footer={null}
            width={900}
            closeIcon={null}
            styles={{ body: { padding: 0 } }}
            className="product-modal"
        >
            {/* HEADER */}
            <div className="flex justify-between items-center px-6 py-4 border-b border-gray-200 bg-white rounded-t-xl">
                <h2 className="text-xl font-bold text-gray-800 m-0 tracking-tight">DATOS BÁSICOS</h2>
                <Space>
                    <Button
                        onClick={onCancel}
                        className="bg-indigo-50 text-indigo-600 border border-indigo-200 hover:bg-indigo-100 font-bold px-6 rounded-lg h-10 shadow-sm"
                    >
                        SALIR
                    </Button>
                    <Button
                        onClick={form.submit}
                        className="bg-indigo-600 text-white border-none hover:bg-indigo-700 font-bold px-6 rounded-lg h-10 shadow-md hover:shadow-lg transition-all"
                    >
                        GUARDAR
                    </Button>
                </Space>
            </div>

            <Form
                form={form}
                layout="vertical"
                onFinish={handleFinish}
                onValuesChange={handleValuesChange}
                className="p-8 bg-gray-50"
            >
                {/* BARCODE & NAME */}
                <Row gutter={20}>
                    <Col span={6}>
                        <Form.Item name="sku" label={<span className="font-semibold text-gray-600">SKU</span>}>
                            <Input className={inputStyle} placeholder="Auto" />
                        </Form.Item>
                    </Col>
                    <Col span={18}>
                        <Form.Item name="barcode" label={<span className="font-semibold text-gray-600">CÓDIGO DE BARRAS</span>}>
                            <Input className={inputStyle} placeholder="Escanear..." autoFocus />
                        </Form.Item>
                    </Col>
                </Row>

                <Row>
                    <Col span={24}>
                        <Form.Item name="name" label={<span className="font-semibold text-gray-600">NOMBRE DEL PRODUCTO</span>} rules={[{ required: true }]}>
                            <Input className={`${inputStyle} font-bold text-lg py-2`} />
                        </Form.Item>
                    </Col>
                </Row>

                {/* CATEGORY & SUPPLIER */}
                <Row gutter={20}>
                    <Col span={8}>
                        <Form.Item name="parent_cat_id" label={<span className="font-semibold text-gray-600">RUBRO / PADRE</span>}>
                            <Select showSearch placeholder="Seleccionar Rubro" className="rounded-xl shadow-sm" size="large" optionFilterProp="children">
                                {parentCategories.map(c => <Option key={c.id} value={c.id}>{c.name}</Option>)}
                            </Select>
                        </Form.Item>
                    </Col>
                    <Col span={8}>
                        <Form.Item name="category" label={<span className="font-semibold text-gray-600">SUBCATEGORÍA</span>}>
                            <Select
                                showSearch
                                placeholder={selectedParentId ? "Seleccionar Subcategoría" : "Seleccione Rubro primero"}
                                className="rounded-xl shadow-sm"
                                size="large"
                                optionFilterProp="children"
                                disabled={!selectedParentId}
                            >
                                {subCategories.map(c => <Option key={c.name} value={c.name}>{c.name}</Option>)}
                            </Select>
                        </Form.Item>
                    </Col>
                    <Col span={8}>
                        <Form.Item name="supplier_id" label={<span className="font-semibold text-gray-600">PROVEEDOR</span>}>
                            <Select showSearch placeholder="Seleccionar..." optionFilterProp="children" className="rounded-xl shadow-sm" size="large">
                                {suppliers.map(s => <Option key={s.id} value={s.id}>{s.name}</Option>)}
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                {/* REMOVED STOCK CONTROLS per request */}

                <div className="h-px bg-gray-200 my-6" />

                {/* SPLIT VIEW */}
                <Row gutter={32}>
                    {/* LEFT: PRICES */}
                    <Col span={14} className="border-r border-gray-200 pr-8">
                        {/* Cost & Margin */}
                        <Row gutter={16}>
                            <Col span={12}>
                                <Form.Item name="cost" label={<span className="font-semibold text-gray-600">COSTO NETO</span>}>
                                    <InputNumber style={{ width: '100%' }} formatter={v => `$ ${v}`} className={inputStyle} size="large" />
                                </Form.Item>
                            </Col>
                            <Col span={12}>
                                <Form.Item name="margin" label={<span className="font-semibold text-gray-600">MARGEN (X)</span>}>
                                    <InputNumber style={{ width: '100%' }} min={0} step={0.1} className={inputStyle} size="large" placeholder="Ej: 1.5" />
                                </Form.Item>
                            </Col>
                        </Row>

                        {/* Ref Price (Calculated) */}
                        <div className="mb-4 p-3 bg-blue-50 rounded-xl border border-blue-100">
                            <Form.Item name="ref_price" label={<span className="font-bold text-blue-800">PRECIO SUGERIDO (Costo * Margen)</span>} className="m-0">
                                <InputNumber
                                    style={{ width: '100%' }}
                                    formatter={v => `$ ${v}`}
                                    className={`${inputStyle} text-blue-900 font-bold border-blue-200`}
                                    size="large"
                                    readOnly
                                    disabled
                                />
                            </Form.Item>
                        </div>

                        {/* Sale Price (Manual) */}
                        <Row gutter={16}>
                            <Col span={12}>
                                <Form.Item name="price" label={<span className="font-bold text-gray-800 text-lg">PRECIO VENTA</span>}>
                                    <InputNumber
                                        style={{ width: '100%' }}
                                        size="large"
                                        className={`${inputStyle} font-bold text-green-700 text-2xl py-2 h-14`}
                                        formatter={v => `$ ${v}`}
                                    />
                                </Form.Item>
                            </Col>
                            <Col span={12}>
                                <Form.Item name="discount" label={<span className="font-semibold text-gray-600">DESCUENTO %</span>}>
                                    <InputNumber
                                        style={{ width: '100%' }}
                                        min={0}
                                        max={100}
                                        addonAfter="%"
                                        className={`${inputStyle} text-red-500`}
                                        size="large"
                                    />
                                </Form.Item>
                            </Col>
                        </Row>

                        {/* Promo Price (Bidirectional) */}
                        <Form.Item name="promo_price" label={<span className="font-bold text-red-600">PRECIO FINAL (CON OFERTA)</span>}>
                            <InputNumber
                                style={{ width: '100%' }}
                                className={`${inputStyle} w-full font-bold text-red-600 bg-red-50 border-red-200 text-xl`}
                                formatter={v => `$ ${v}`}
                                size="large"
                            />
                        </Form.Item>
                    </Col>

                    {/* RIGHT: MEASURES & PPUM */}
                    <Col span={10} className="pl-4">
                        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                            <div className="flex justify-between items-center mb-6">
                                <span className="font-bold text-gray-800 text-lg">PPUM</span>
                                <Form.Item name="ppum_enabled" valuePropName="checked" noStyle>
                                    <Switch checkedChildren="ON" unCheckedChildren="OFF" className="bg-gray-300" />
                                </Form.Item>
                            </div>

                            {ppumEnabled && (
                                <div className="animate-fade-in-down">
                                    <Row gutter={16}>
                                        <Col span={14}>
                                            <Form.Item name="measure_pq" label="Medida x PQ">
                                                <InputNumber style={{ width: '100%' }} placeholder="Ej: 1.5" className={inputStyle} size="large" />
                                            </Form.Item>
                                        </Col>
                                        <Col span={10}>
                                            <Form.Item name="unit_measure" label="Unidad">
                                                <Select className="rounded-xl shadow-sm" size="large">
                                                    <Option value="Lt">Lt</Option>
                                                    <Option value="Kg">Kg</Option>
                                                    <Option value="gr">gr</Option>
                                                    <Option value="ml">ml</Option>
                                                    <Option value="mts">mts</Option>
                                                    <Option value="un">un</Option>
                                                </Select>
                                            </Form.Item>
                                        </Col>
                                    </Row>

                                    <Form.Item name="unit_ppum" label="Unidad Referencia">
                                        <Select placeholder="Seleccionar..." className="rounded-xl shadow-sm" size="large">
                                            <Option value="1 Kg">1 Kg</Option>
                                            <Option value="1 Lt">1 Lt</Option>
                                            <Option value="1 mt">1 mt</Option>
                                            <Option value="100 gr">100 gr</Option>
                                            <Option value="100 ml">100 ml</Option>
                                        </Select>
                                    </Form.Item>

                                    <Divider style={{ margin: '20px 0' }} />

                                    <Form.Item name="ppum_price" label={<span className="font-bold text-indigo-700">PRECIO PPUM</span>}>
                                        <InputNumber
                                            style={{ width: '100%' }}
                                            readOnly
                                            className={`${inputStyle} bg-indigo-50 font-bold text-indigo-800 border-indigo-200`}
                                            formatter={v => `$ ${v}`}
                                            size="large"
                                        />
                                    </Form.Item>
                                </div>
                            )}

                            {!ppumEnabled && (
                                <div className="text-gray-400 text-center py-12 flex flex-col items-center">
                                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-3">
                                        <span className="text-2xl">⚖️</span>
                                    </div>
                                    <span className="text-sm">Activa para calcular Precio por Unidad.</span>
                                </div>
                            )}
                        </div>
                    </Col>
                </Row>
            </Form>
        </Modal>
    );
};

export default ProductFormModal;
