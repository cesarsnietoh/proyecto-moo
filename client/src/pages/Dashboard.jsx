import React, { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic } from 'antd';
import { ShoppingOutlined, DollarOutlined, DropboxOutlined } from '@ant-design/icons';
import axios from 'axios';

const Dashboard = () => {
    const [stats, setStats] = useState({ products: 0, stock: 0, value: 0 });

    useEffect(() => {
        // Mock fetch or real fetch
        fetchStats();
    }, []);

    const fetchStats = async () => {
        try {
            const res = await axios.get('http://localhost:3000/api/products');
            const products = res.data;
            const totalStock = products.reduce((acc, p) => acc + p.stock, 0);
            const totalValue = products.reduce((acc, p) => acc + (p.price * p.stock), 0);
            setStats({ products: products.length, stock: totalStock, value: totalValue });
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="p-4">
            <h1 className="text-2xl font-bold mb-4">Dashboard</h1>
            <div className="mb-6 p-2 bg-blue-100 text-blue-800 rounded inline-block font-mono text-sm border border-blue-200">
                <strong>Versión:</strong> v3.6 - BUILD {new Date().toLocaleTimeString()} ✅
            </div>
            <Row gutter={16}>
                <Col span={8}>
                    <Card>
                        <Statistic
                            title="Total Productos"
                            value={stats.products}
                            prefix={<ShoppingOutlined />}
                        />
                    </Card>
                </Col>
                <Col span={8}>
                    <Card>
                        <Statistic
                            title="Stock Total"
                            value={stats.stock}
                            prefix={<DropboxOutlined />}
                        />
                    </Card>
                </Col>
                <Col span={8}>
                    <Card>
                        <Statistic
                            title="Valor Inventario"
                            value={stats.value}
                            prefix={<DollarOutlined />}
                            precision={0}
                            prefix="$"
                        />
                    </Card>
                </Col>
            </Row>
        </div>
    );
};

export default Dashboard;
