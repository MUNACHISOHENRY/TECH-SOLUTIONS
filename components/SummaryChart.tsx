import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { SummaryData, Person } from '../types';

interface SummaryChartProps {
  data: SummaryData[];
  people: Person[];
}

const COLORS = ['#6366f1', '#10b981', '#f43f5e', '#f59e0b', '#8b5cf6', '#ec4899'];

export const SummaryChart: React.FC<SummaryChartProps> = ({ data, people }) => {
  const chartData = data
    .filter(d => d.fairShare > 0)
    .map((d) => {
      const person = people.find(p => p.id === d.personId);
      return {
        name: person?.name || 'Unknown',
        value: d.fairShare,
      };
    });

  if (chartData.length === 0) {
    return (
        <div className="h-64 flex items-center justify-center text-slate-500">
            No data to display
        </div>
    )
  }

  return (
    <div className="w-full h-72">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={80}
            paddingAngle={5}
            dataKey="value"
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip 
            contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#f8fafc' }}
            itemStyle={{ color: '#f8fafc' }}
            formatter={(value: number) => [`$${value.toFixed(2)}`, 'Monthly Share']}
          />
          <Legend verticalAlign="bottom" height={36}/>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};