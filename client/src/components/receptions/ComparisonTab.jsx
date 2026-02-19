import React, { useState, useEffect } from 'react';
import { Table, Button, Tag, Empty, Spin, Card, Collapse } from 'antd';
import { DownloadOutlined, CheckCircleOutlined, WarningOutlined, PlusCircleOutlined } from '@ant-design/icons';
import axios from 'axios';
import Papa from 'papaparse';

const ComparisonTab = ({ receptionId }) => {
    const [matches, setMatches] = useState([]);
    const [missing, setMissing] = useState([]);
    const [extras, setExtras] = useState([]);
    const [loading, setLoading] = useState(false);

    const API_URL = 'http://localhost:3001/api';

    useEffect(() => {
        if (receptionId) {
            generateComparison();
        }
    }, [receptionId]);

    const generateComparison = async () => {
        setLoading(true);
        try {
            // Fetch both lists
            const [expRes, recRes] = await Promise.all([
                axios.get(`${API_URL}/receptions/${receptionId}/expected`),
                axios.get(`${API_URL}/receptions/${receptionId}/received`)
            ]);

            const expected = expRes.data || [];
            const received = recRes.data || [];

            const newMatches = [];
            const newMissing = [];
            const newExtras = [];

            // 1. Check Expected items
            for (const exp of expected) {
                // Find matching received item
                // Use strict SKU match logic
                const rec = received.find(r =>
                    r.sku === exp.product_sku ||
                    r.barcode === exp.product_sku ||
                    (r.sku && exp.product_sku && r.sku.trim() === exp.product_sku.trim())
                );

                if (!rec) {
                    newMissing.push({
                        ...exp,
                        receivedQty: 0,
                        difference: -exp.quantity,
                        expectedTotal: exp.quantity * exp.price,
                        receivedTotal: 0,
                        valueDiff: -(exp.quantity * exp.price)
                    });
                } else if (rec.quantity === exp.quantity) {
                    newMatches.push({
                        ...exp,
                        receivedQty: rec.quantity,
                        total: exp.quantity * exp.price
                    });
                } else {
                    // Partial match (could be under or over, but if it exists in expected list we count it here)
                    // Wait, if received > expected, is it a match + extra? Or just a discrepancy?
                    // User usually wants "Missing" to show what didn't arrive only.
                    // If received != expected, let's put it in "Missing/Discrepancy" table for clarity?
                    // Or keep logic: Missing = Received < Expected. Extra = Received > Expected (or not in expected).

                    const diff = rec.quantity - exp.quantity;
                    if (diff < 0) {
                        newMissing.push({
                            ...exp,
                            receivedQty: rec.quantity,
                            difference: diff,
                            expectedTotal: exp.quantity * exp.price,
                            receivedTotal: rec.quantity * exp.price,
                            valueDiff: diff * exp.price
                        });
                    } else {
                        // Received MORE than expected BUT it was in the expected list.
                        // Can be considered "Extra" but tied to an expected time.
                        // Let's put in extras for the surplus amount? 
                        // Simplified: Put in Matches but mark as Over? 
                        // Let's put in "Matches/Discrepancies"? 
                        // User wants simple lists. Let's put strict matches in Matches.
                        // Discrepancies in Missing (if under) or Extras (if over)? 

                        // Actually, let's treat "Missing" as "Differences" table?
                        // No, let's stick to:
                        // Matches: Exact quantity match.
                        // Missing: Received < Expected.
                        // Extras: Received > Expected (surplus) OR Received item not in Expected list.

                        // If Received > Expected:
                        // Add "Match" part to matches? No, confusing.
                        // Let's add the surplus to Extras?

                        newMatches.push({
                            ...exp,
                            receivedQty: exp.quantity, // Matched up to expected
                            total: exp.quantity * exp.price
                        });

                        newExtras.push({
                            sku: rec.sku,
                            product_name: rec.product_name,
                            quantity: diff, // Surplus
                            price: rec.price || exp.price,
                            total: diff * (rec.price || exp.price),
                            isSurplus: true
                        });
                    }
                }
            }

            // 2. Check totally new items in Received (not in Expected)
            for (const rec of received) {
                const exp = expected.find(e =>
                    e.product_sku === rec.sku ||
                    e.product_sku === rec.barcode ||
                    (rec.sku && e.product_sku && rec.sku.trim() === e.product_sku.trim())
                );

                if (!exp) {
                    newExtras.push({
                        sku: rec.sku,
                        product_name: rec.product_name,
                        quantity: rec.quantity,
                        price: rec.price || 0,
                        total: rec.quantity * (rec.price || 0),
                        isSurplus: false
                    });
                }
            }

            setMatches(newMatches);
            setMissing(newMissing);
            setExtras(newExtras);

        } catch (error) {
            console.error('Error comparing', error);
        } finally {
            setLoading(false);
        }
    };

    const matchesColumns = [
        { title: 'SKU', dataIndex: 'product_sku', render: t => <span className="font-mono text-xs">{t}</span> },
        { title: 'Producto', dataIndex: 'product_name', render: t => <span className="font-semibold">{t}</span> },
        { title: 'Cant.', dataIndex: 'quantity', width: 80, align: 'center', render: v => <span className="font-bold text-green-600">{v}</span> },
        { title: 'Total', dataIndex: 'total', width: 100, align: 'right', render: v => `$${v?.toLocaleString()}` }
    ];

    const missingColumns = [
        { title: 'SKU', dataIndex: 'product_sku', render: t => <span className="font-mono text-xs">{t}</span> },
        { title: 'Producto', dataIndex: 'product_name', render: t => <span className="font-semibold">{t}</span> },
        { title: 'Esp.', dataIndex: 'quantity', width: 60, align: 'center', render: v => <span className="text-blue-600">{v}</span> },
        { title: 'Rec.', dataIndex: 'receivedQty', width: 60, align: 'center', render: v => <span className="text-orange-600 font-bold">{v}</span> },
        { title: 'Falta', dataIndex: 'difference', width: 70, align: 'center', render: v => <Tag color="red">{v}</Tag> },
        { title: 'Valor No Rec.', dataIndex: 'valueDiff', width: 100, align: 'right', render: v => <span className="text-red-600 font-bold">${Math.abs(v)?.toLocaleString()}</span> }
    ];

    const extrasColumns = [
        { title: 'SKU', dataIndex: 'sku', render: t => <span className="font-mono text-xs">{t}</span> },
        { title: 'Producto', dataIndex: 'product_name', render: t => <span className="font-semibold">{t}</span> },
        { title: 'Cant.', dataIndex: 'quantity', width: 80, align: 'center', render: v => <span className="font-bold text-purple-600">{v}</span> },
        { title: 'Valor Extra', dataIndex: 'total', width: 100, align: 'right', render: v => <span className="text-purple-600 font-bold">+${v?.toLocaleString()}</span> },
        { title: 'Tipo', dataIndex: 'isSurplus', width: 100, align: 'center', render: v => v ? <Tag color="orange">Exceso</Tag> : <Tag color="blue">Nuevo</Tag> }
    ];

    if (loading) return <div className="flex justify-center p-12"><Spin size="large" /></div>;

    const hasData = matches.length > 0 || missing.length > 0 || extras.length > 0;

    const handleExportCSV = () => {
        if (!hasData) return;

        const csvData = [];

        // 1. Matches
        matches.forEach(m => {
            csvData.push({
                'Estatus': 'COINCIDENCIA',
                'SKU': m.product_sku,
                'Producto': m.product_name,
                'Cant. Esperada': m.quantity,
                'Cant. Recibida': m.receivedQty,
                'Diferencia': 0,
                'Precio Unit.': m.price,
                'Total Esperado': m.total,
                'Total Recibido': m.total,
                'Dif. Valor': 0
            });
        });

        // 2. Missing
        missing.forEach(m => {
            csvData.push({
                'Estatus': 'FALTANTE',
                'SKU': m.product_sku,
                'Producto': m.product_name,
                'Cant. Esperada': m.quantity,
                'Cant. Recibida': m.receivedQty,
                'Diferencia': m.difference,
                'Precio Unit.': m.price,
                'Total Esperado': m.expectedTotal,
                'Total Recibido': m.receivedTotal,
                'Dif. Valor': m.valueDiff
            });
        });

        // 3. Extras
        extras.forEach(e => {
            csvData.push({
                'Estatus': e.isSurplus ? 'SOBRANTE' : 'NUEVO',
                'SKU': e.sku,
                'Producto': e.product_name,
                'Cant. Esperada': 0,
                'Cant. Recibida': e.quantity,
                'Diferencia': e.quantity,
                'Precio Unit.': e.price,
                'Total Esperado': 0,
                'Total Recibido': e.total,
                'Dif. Valor': e.total
            });
        });

        // Generate CSV
        const csv = Papa.unparse(csvData);

        // Download
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `reporte_recepcion_${receptionId}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const items = [
        {
            key: '1',
            label: (
                <span className="text-red-600 font-bold flex items-center gap-2">
                    <WarningOutlined /> FALTANTES (Lo que no llegó) <Tag color="red">{missing.length}</Tag>
                </span>
            ),
            children: (
                missing.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Todo llegó correctamente" /> :
                    <Table
                        columns={missingColumns}
                        dataSource={missing}
                        rowKey="product_sku"
                        pagination={false}
                        size="small"
                        scroll={{ y: 400 }}
                        summary={pageData => {
                            const totalVal = pageData.reduce((prev, current) => prev + current.valueDiff, 0);
                            return (
                                <Table.Summary.Row className="bg-red-50 font-bold">
                                    <Table.Summary.Cell index={0} colSpan={5} className="text-right">Total Valor Faltante:</Table.Summary.Cell>
                                    <Table.Summary.Cell index={1} className="text-right text-red-700">${Math.abs(totalVal).toLocaleString()}</Table.Summary.Cell>
                                </Table.Summary.Row>
                            );
                        }}
                    />
            )
        },
        {
            key: '2',
            label: (
                <span className="text-purple-600 font-bold flex items-center gap-2">
                    <PlusCircleOutlined /> SOBRANTES (Lo que llegó de más) <Tag color="purple">{extras.length}</Tag>
                </span>
            ),
            children: (
                extras.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No hay sobrantes" /> :
                    <Table
                        columns={extrasColumns}
                        dataSource={extras}
                        rowKey="sku"
                        pagination={false}
                        size="small"
                        scroll={{ y: 400 }}
                        summary={pageData => {
                            const totalVal = pageData.reduce((prev, current) => prev + current.total, 0);
                            return (
                                <Table.Summary.Row className="bg-purple-50 font-bold">
                                    <Table.Summary.Cell index={0} colSpan={3} className="text-right">Total Valor Extra:</Table.Summary.Cell>
                                    <Table.Summary.Cell index={1} className="text-right text-purple-700">${totalVal.toLocaleString()}</Table.Summary.Cell>
                                    <Table.Summary.Cell index={2} />
                                </Table.Summary.Row>
                            );
                        }}
                    />
            )
        },
        {
            key: '3',
            label: (
                <span className="text-green-600 font-bold flex items-center gap-2">
                    <CheckCircleOutlined /> COINCIDENCIAS (Llegó OK) <Tag color="green">{matches.length}</Tag>
                </span>
            ),
            children: (
                <Table
                    columns={matchesColumns}
                    dataSource={matches}
                    rowKey="product_sku"
                    pagination={false}
                    size="small"
                    scroll={{ y: 300 }}
                />
            )
        }
    ];

    return (
        <div className="h-full flex flex-col gap-4 pb-4">
            <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm border border-gray-100 shrink-0">
                <h2 className="text-xl font-bold text-gray-800 m-0">📊 Reporte de Auditoría</h2>
                <div className="flex gap-2">
                    <Button
                        onClick={handleExportCSV}
                        icon={<DownloadOutlined />}
                        disabled={!hasData}
                    >
                        Exportar CSV
                    </Button>
                    <Button
                        type="primary"
                        onClick={generateComparison}
                        className="bg-indigo-600 hover:bg-indigo-700"
                    >
                        Actualizar Reporte
                    </Button>
                </div>
            </div>

            <div className="flex-1 overflow-auto bg-white rounded-lg shadow-sm border border-gray-100 p-2">
                <Collapse items={items} defaultActiveKey={['1', '2', '3']} size="large" />
            </div>
        </div>
    );
};

export default ComparisonTab;
