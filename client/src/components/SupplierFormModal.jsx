import React, { useEffect } from 'react';
import { Modal, Form, Input, Button, Space } from 'antd';

const SupplierFormModal = ({ visible, onCancel, onSave, editingSupplier }) => {
    const [form] = Form.useForm();

    useEffect(() => {
        if (visible) {
            if (editingSupplier) {
                form.setFieldsValue(editingSupplier);
            } else {
                form.resetFields();
            }
        }
    }, [visible, editingSupplier, form]);

    return (
        <Modal
            open={visible}
            onCancel={onCancel}
            footer={null}
            width={600}
            closeIcon={null}
            styles={{ body: { padding: 0 } }}
            className="supplier-modal rounded-xl overflow-hidden"
            centered
        >
            {/* HEADER */}
            <div className="flex justify-between items-center px-6 py-4 border-b border-gray-200 bg-white">
                <h2 className="text-xl font-bold text-gray-800 m-0 tracking-tight">DATOS BASICOS</h2>
                <Space>
                    <Button
                        onClick={onCancel}
                        className="bg-indigo-50 text-indigo-600 border border-indigo-200 hover:bg-indigo-100 font-bold px-6 rounded-lg h-9 shadow-sm"
                    >
                        SALIR
                    </Button>
                    <Button
                        onClick={form.submit}
                        className="bg-indigo-600 text-white border-none hover:bg-indigo-700 font-bold px-6 rounded-lg h-9 shadow-md hover:shadow-lg transition-all"
                    >
                        GUARDAR
                    </Button>
                </Space>
            </div>

            {/* FORM */}
            <Form
                form={form}
                layout="vertical"
                onFinish={onSave}
                className="p-8 bg-gray-50"
            >
                <div className="flex gap-4">
                    {/* ID FIELD */}
                    <div className="w-1/4">
                        <Form.Item label={<span className="font-semibold text-gray-600">ID</span>}>
                            <Input
                                disabled
                                placeholder="000000"
                                className="bg-gray-200 text-gray-500 border-gray-300 rounded-lg text-center font-mono"
                                value={editingSupplier ? editingSupplier.id : ''}
                            />
                        </Form.Item>
                    </div>

                    {/* NAME FIELD */}
                    <div className="w-3/4">
                        <Form.Item
                            name="name"
                            label={<span className="font-semibold text-gray-600">NOMBRE DEL PROVEEDOR</span>}
                            rules={[{ required: true, message: 'El nombre es obligatorio' }]}
                        >
                            <Input
                                className="rounded-xl border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 transition-all py-2 text-lg font-semibold text-gray-800"
                                placeholder="Ingresar nombre..."
                            />
                        </Form.Item>
                    </div>
                </div>
            </Form>
        </Modal>
    );
};

export default SupplierFormModal;
