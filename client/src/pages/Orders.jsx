import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Button, message, Modal, Form, DatePicker, Select, Upload } from 'antd';
import { PlusOutlined, DeleteOutlined, EyeOutlined, UploadOutlined } from '@ant-design/icons';
import axios from 'axios';
import moment from 'moment';

const { Option } = Select;

const Orders = () => {
    const navigate = useNavigate();
    const [orders, setOrders] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [form] = Form.useForm();

    const API_URL = 'http://localhost:3001/api';

    useEffect(() => {
        fetchOrders();
        fetchSuppliers();
    }, []);

    const fetchOrders = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/orders`);
            setOrders(res.data);
        } catch (error) {
            message.error('Error al cargar pedidos');
        } finally {
            setLoading(false);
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

    const handleNewOrder = () => {
        form.resetFields();
        form.setFieldsValue({ date: moment() });
        setIsModalVisible(true);
    };

    const handleCreateOrder = async (values) => {
        try {
            const response = await axios.post(`${API_URL}/orders`, {
                supplier_id: values.supplier_id,
                date: values.date.format('YYYY-MM-DD'),
                status: 'pending'
            });
            message.success('Pedido creado');
            setIsModalVisible(false);
            // Navigate to detail page
            navigate(`/import/${response.data.id}`);
        } catch (error) {
            message.error('Error al crear pedido');
        }
    };

    const handleDelete = async (id) => {
        Modal.confirm({
            title: '¿Eliminar pedido?',
            content: 'Esta acción no se puede deshacer',
            okText: 'Eliminar',
            okType: 'danger',
            cancelText: 'Cancelar',
            onOk: async () => {
                try {
                    await axios.delete(`${API_URL}/orders/${id}`);
                    message.success('Pedido eliminado');
                    fetchOrders();
                } catch (error) {
                    message.error('Error al eliminar pedido');
                }
            }
        });
    };

    const handleUploadCSV = async (info) => {
        const formData = new FormData();
        formData.append('file', info.file);

        try {
            const response = await axios.post(`${API_URL}/orders/import-csv`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            message.success('CSV importado correctamente');
            fetchOrders();
            // Navigate to the created order
            if (response.data.orderId) {
                navigate(`/import/${response.data.orderId}`);
            }
        } catch (error) {
            message.error('Error al importar CSV');
        }
    };

    const columns = [
        {
            title: '#',
            dataIndex: 'id',
            key: 'id',
            width: 80,
            render: (text) => <span className="font-mono">#{text}</span>
        },
        {
            title: 'Proveedor',
            dataIndex: 'supplier_name',
            key: 'supplier_name',
            render: (text) => text || 'Sin proveedor'
        },
        {
            title: 'Fecha',
            dataIndex: 'date',
            key: 'date',
            render: (date) => moment(date).format('DD/MM/YYYY')
        },
        {
            title: 'Total',
            dataIndex: 'total_cost',
            key: 'total_cost',
            render: (value) => `$ ${value?.toLocaleString() || 0}`
        },
        {
            title: 'Estado',
            dataIndex: 'status',
            key: 'status',
            render: (status) => {
                const colors = {
                    pending: 'orange',
                    completed: 'green',
                    cancelled: 'red'
                };
                const labels = {
                    pending: 'Pendiente',
                    completed: 'Completado',
                    cancelled: 'Cancelado'
                };
                return <span className={`text-${colors[status]}-600`}>{labels[status] || status}</span>;
            }
        },
        {
            title: 'Acciones',
            key: 'actions',
            width: 150,
            render: (_, record) => (
                <div className="flex gap-2">
                    <Button
                        type="link"
                        icon={<EyeOutlined />}
                        onClick={() => navigate(`/import/${record.id}`)}
                    >
                        Ver
                    </Button>
                    <Button
                        type="link"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => handleDelete(record.id)}
                    >
                        Eliminar
                    </Button>
                </div>
            )
        }
    ];

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold text-gray-800">Pedidos de Compra</h1>
                <div className="flex gap-3">
                    <Upload
                        accept=".csv"
                        showUploadList={false}
                        customRequest={handleUploadCSV}
                    >
                        <Button icon={<UploadOutlined />} size="large">
                            Subir CSV
                        </Button>
                    </Upload>
                    <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={handleNewOrder}
                        size="large"
                    >
                        Nuevo Pedido
                    </Button>
                </div>
            </div>

            <Table
                columns={columns}
                dataSource={orders}
                rowKey="id"
                loading={loading}
                pagination={{
                    pageSize: 20,
                    showSizeChanger: true,
                    showTotal: (total) => `Total: ${total} pedidos`
                }}
                className="bg-white rounded-xl shadow"
            />

            <Modal
                title="Crear Nuevo Pedido"
                open={isModalVisible}
                onCancel={() => setIsModalVisible(false)}
                footer={null}
                width={500}
            >
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={handleCreateOrder}
                >
                    <Form.Item
                        name="supplier_id"
                        label="Proveedor"
                        rules={[{ required: true, message: 'Seleccione un proveedor' }]}
                    >
                        <Select
                            size="large"
                            placeholder="Seleccionar proveedor"
                            showSearch
                            optionFilterProp="children"
                        >
                            {suppliers.map(s => (
                                <Option key={s.id} value={s.id}>{s.name}</Option>
                            ))}
                        </Select>
                    </Form.Item>

                    <Form.Item
                        name="date"
                        label="Fecha"
                        rules={[{ required: true, message: 'Seleccione una fecha' }]}
                    >
                        <DatePicker size="large" style={{ width: '100%' }} format="DD/MM/YYYY" />
                    </Form.Item>

                    <div className="flex justify-end gap-3 mt-6">
                        <Button onClick={() => setIsModalVisible(false)}>
                            Cancelar
                        </Button>
                        <Button type="primary" htmlType="submit">
                            Crear y Continuar
                        </Button>
                    </div>
                </Form>
            </Modal>
        </div>
    );
};

export default Orders;
