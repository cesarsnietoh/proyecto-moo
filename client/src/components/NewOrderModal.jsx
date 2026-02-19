import React, { useEffect, useState } from 'react';
import { Modal, Form, Input, Select, Button, DatePicker, InputNumber } from 'antd';
import axios from 'axios';
import moment from 'moment';

const { Option } = Select;

const NewOrderModal = ({ visible, onCancel, onSave, initialValues }) => {
    const [form] = Form.useForm();
    const [suppliers, setSuppliers] = useState([]);

    useEffect(() => {
        if (visible) {
            fetchSuppliers();
            form.resetFields();
            if (initialValues) {
                form.setFieldsValue({
                    ...initialValues,
                    date: moment(initialValues.date)
                });
            } else {
                form.setFieldsValue({
                    date: moment()
                });
            }
        }
    }, [visible, initialValues]);

    const fetchSuppliers = async () => {
        try {
            const res = await axios.get('http://localhost:3001/api/suppliers');
            setSuppliers(res.data);
        } catch (error) {
            console.error('Error fetching suppliers:', error);
        }
    };

    const handleFinish = (values) => {
        onSave({
            ...values,
            date: values.date.toISOString(),
            amount_invoiced: values.amount_invoiced || 0,
            amount_received: values.amount_received || 0
        });
    };

    return (
        <Modal
            open={visible}
            onCancel={onCancel}
            footer={null}
            title={<span className="text-xl font-bold text-gray-700">{initialValues ? 'EDITAR PEDIDO' : 'NUEVO PEDIDO'}</span>}
            width={500}
            className="rounded-lg overflow-hidden"
        >
            <Form
                form={form}
                layout="vertical"
                onFinish={handleFinish}
                className="p-4"
            >
                {/* ID Field (Read-only simulation) */}
                <Form.Item label="ID PEDIDO">
                    <Input
                        disabled
                        placeholder={initialValues ? `#${initialValues.id}` : "AUTOGENERADO"}
                        className="bg-gray-100 text-center font-mono text-gray-500"
                    />
                </Form.Item>

                {/* Supplier Select */}
                <Form.Item
                    name="supplier_id"
                    label="PROVEEDOR"
                    rules={[{ required: true, message: 'Selecciona un proveedor' }]}
                >
                    <Select placeholder="Seleccionar proveedor" size="large">
                        {suppliers.map(s => (
                            <Option key={s.id} value={s.id}>{s.name}</Option>
                        ))}
                    </Select>
                </Form.Item>

                {/* Date Field (Now Enabled) */}
                <Form.Item
                    name="date"
                    label="FECHA DE EMISIÓN"
                    rules={[{ required: true, message: 'Selecciona una fecha' }]}
                >
                    <DatePicker
                        className="w-full"
                        format="DD/MM/YYYY"
                        size="large"
                    />
                </Form.Item>

                {/* Amounts (Added for utility, though user didn't explicitly ask in modal requirements, 
                     it's needed to populate the table columns) */}
                <div className="flex gap-4">
                    <div className="flex-1">
                        <Form.Item name="amount_invoiced" label="$ FACTURADO">
                            <InputNumber
                                className="w-full"
                                formatter={value => `$ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                                parser={value => value.replace(/\$\s?|(\.*)/g, '')}
                                min={0}
                                placeholder="$ 0"
                                size="large"
                            />
                        </Form.Item>
                    </div>
                    <div className="flex-1">
                        <Form.Item name="amount_received" label="$ RECIBIDO">
                            <InputNumber
                                className="w-full"
                                formatter={value => `$ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                                parser={value => value.replace(/\$\s?|(\.*)/g, '')}
                                min={0}
                                placeholder="$ 0"
                                size="large"
                            />
                        </Form.Item>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-3 mt-6">
                    <Button
                        onClick={onCancel}
                        className="bg-blue-100 text-blue-600 border-none font-bold hover:bg-blue-200 px-6 py-2 h-auto rounded"
                    >
                        SALIR
                    </Button>
                    <Button
                        type="primary"
                        htmlType="submit"
                        className="bg-purple-600 hover:bg-purple-700 font-bold px-6 py-2 h-auto rounded border-none"
                    >
                        GUARDAR
                    </Button>
                </div>
            </Form>
        </Modal>
    );
};

export default NewOrderModal;
