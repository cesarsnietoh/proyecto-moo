import React, { useEffect, useState } from 'react';
import { Modal, Table, Button, message } from 'antd';
import axios from 'axios';
import { formatCurrency } from '../utils/format';

const OrderDetailModal = ({ visible, onCancel, order }) => {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (visible && order) {
            fetchItems();
        } else {
            setItems([]);
        }
    }, [visible, order]);

    const fetchItems = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`http://localhost:3001/api/orders/${order.id}/items`);
            setItems(res.data);
        } catch (error) {
            message.error('Error al cargar items');
        } finally {
            setLoading(false);
        }
    };

    const columns = [
        { title: 'SKU', dataIndex: 'product_sku', key: 'sku', render: (text) => <span className="font-mono">{text}</span> },
        { title: 'PRODUCTO', dataIndex: 'product_name', key: 'name', render: (text) => <span className="font-bold text-gray-700">{text || '(Sin Ficha)'}</span> },
        { title: 'CANTIDAD', dataIndex: 'quantity', key: 'qty', align: 'right' },
        { title: 'COSTO U.', dataIndex: 'unit_cost', key: 'cost', align: 'right', render: val => formatCurrency(val) },
        { title: 'TOTAL LINEA', key: 'total', align: 'right', render: (_, r) => <span className="font-semibold">{formatCurrency(r.quantity * r.unit_cost)}</span> },
    ];

    return (
        <Modal
            open={visible}
            onCancel={onCancel}
            title={order ? `DETALLE PEDIDO #${order.id} - ${order.supplier_name || ''}` : 'DETALLE'}
            footer={[
                <Button key="close" onClick={onCancel} type="primary">Cerrar</Button>
            ]}
            width={800}
        >
            <Table
                dataSource={items}
                columns={columns}
                rowKey="id"
                loading={loading}
                pagination={false}
                summary={pageData => {
                    const total = pageData.reduce((sum, current) => sum + (current.quantity * current.unit_cost), 0);
                    return (
                        <Table.Summary.Row>
                            <Table.Summary.Cell index={0} colSpan={4} align="right"><span className="font-bold">TOTAL</span></Table.Summary.Cell>
                            <Table.Summary.Cell index={1} align="right"><span className="font-bold text-lg">{formatCurrency(total)}</span></Table.Summary.Cell>
                        </Table.Summary.Row>
                    );
                }}
            />
        </Modal>
    );
};

export default OrderDetailModal;
