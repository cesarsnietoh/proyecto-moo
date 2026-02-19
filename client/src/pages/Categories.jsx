import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, message, Modal, Form, Select } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import axios from 'axios';

const Categories = () => {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [form] = Form.useForm();

    const API_URL = 'http://localhost:3001/api/categories';

    useEffect(() => {
        fetchCategories();
    }, []);

    const fetchCategories = async () => {
        setLoading(true);
        try {
            const res = await axios.get(API_URL);
            setCategories(res.data);
        } catch (error) {
            message.error('Error al cargar categorías');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (values) => {
        try {
            await axios.post(API_URL, values);
            message.success('Categoría creada');
            setIsModalVisible(false);
            form.resetFields();
            fetchCategories();
        } catch (error) {
            message.error('Error al guardar (¿Nombre duplicado?)');
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('¿Eliminar categoría?')) {
            try {
                await axios.delete(`${API_URL}/${id}`);
                fetchCategories();
            } catch (error) {
                message.error('Error al borrar');
            }
        }
    };

    // Helper: Map parent_id to name
    const getParentName = (parentId) => {
        const parent = categories.find(c => c.id === parentId);
        return parent ? parent.name : '-';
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
            title: 'NOMBRE',
            dataIndex: 'name',
            key: 'name',
            render: (text) => <span className="font-bold text-gray-700 uppercase">{text}</span>
        },
        {
            title: 'CATEGORÍA PADRE',
            dataIndex: 'parent_id',
            key: 'parent_id',
            render: (parentId) => (
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${parentId ? 'bg-indigo-50 text-indigo-600 border border-indigo-100' : 'text-gray-400'}`}>
                    {getParentName(parentId)}
                </span>
            )
        },
        {
            title: 'ACCIONES',
            key: 'action',
            width: 100,
            render: (_, record) => (
                <Button danger icon={<DeleteOutlined />} onClick={() => handleDelete(record.id)} />
            ),
        },
    ];

    // Filter potential parents (exclude self logic not needed for create, but good practice if update implemented)
    // Only root categories can be parents for now to avoid deep nesting complexity? 
    // User asked for "Subcategories", implying 1 level depth usually, but let's allow any existing.
    const parentOptions = categories.map(c => ({ label: c.name, value: c.id }));

    return (
        <div className="flex flex-col h-full bg-transparent">
            <div className="px-8 py-6 flex justify-between items-center bg-white/50 backdrop-blur-sm border-b border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="w-1.5 h-8 bg-purple-600 rounded-full shadow-sm"></div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800 tracking-tight leading-none">Categorías</h1>
                        <p className="text-xs text-gray-500 font-medium mt-1">Clasificación y Subcategorías</p>
                    </div>
                </div>
                <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    className="h-11 px-6 font-semibold shadow-purple-200 shadow-lg bg-purple-600 hover:bg-purple-700 border-none"
                    onClick={() => setIsModalVisible(true)}
                >
                    Nueva Categoría
                </Button>
            </div>

            <div className="flex-1 overflow-auto px-8 py-4">
                <Table
                    columns={columns}
                    dataSource={categories}
                    rowKey="id"
                    loading={loading}
                    pagination={false}
                    className="shadow-sm rounded-xl overflow-hidden bg-white"
                />
            </div>

            <Modal
                title="Nueva Categoría"
                open={isModalVisible}
                onCancel={() => setIsModalVisible(false)}
                footer={null}
            >
                <Form form={form} layout="vertical" onFinish={handleSave}>
                    <div className="flex gap-4">
                        <div className="w-1/4">
                            <Form.Item label="ID">
                                <Input disabled placeholder="###" className="bg-gray-100 text-center font-mono" />
                            </Form.Item>
                        </div>
                        <div className="w-3/4">
                            <Form.Item name="name" label="Nombre" rules={[{ required: true, message: 'Nombre obligatorio' }]}>
                                <Input placeholder="Ej: BEBIDAS" />
                            </Form.Item>
                        </div>
                    </div>

                    <Form.Item name="parent_id" label="Categoría Padre (Opcional)">
                        <Select
                            placeholder="Seleccionar..."
                            allowClear
                            options={parentOptions}
                            showSearch
                            optionFilterProp="label"
                        />
                    </Form.Item>

                    <Form.Item>
                        <Button type="primary" htmlType="submit" className="w-full bg-purple-600 h-10 font-bold">
                            Guardar
                        </Button>
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};

export default Categories;
