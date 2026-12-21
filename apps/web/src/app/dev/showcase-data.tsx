import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts'

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

import { Sample, ShowcaseSection } from './showcase-section'

const ROWS = [
  { name: 'Nguyễn Thị Lan', email: 'lan@example.com', role: 'Biên tập', created: '01/11/2026' },
  { name: 'Trần Minh', email: 'minh@example.com', role: 'Người học', created: '13/11/2026' },
  { name: 'Lê Hà Linh', email: 'halinh@example.com', role: 'Quản trị', created: '02/12/2026' },
]

const DAYS = Array.from({ length: 14 }, (_, index) => ({ label: `${index + 1}/12`, value: [12, 18, 9, 22, 30, 26, 14, 19, 24, 28, 17, 21, 33, 25][index] ?? 0 }))
const CONFIG: ChartConfig = { value: { label: 'Người học', color: 'var(--chart-1)' } }

export function ShowcaseData() {
  return (
    <ShowcaseSection id="data" title="Bảng và biểu đồ" note="Table của các trang quản trị (cuộn ngang trong khung khi hẹp), Chart (recharts) của Tổng quan quản trị.">
      <Sample label="Table" className="w-full">
        <Table>
          <TableCaption>Tài khoản mới</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Tên</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead>Vai trò</TableHead>
              <TableHead>Ngày tạo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ROWS.map((row) => (
              <TableRow key={row.email}>
                <TableCell>{row.name}</TableCell>
                <TableCell>{row.email}</TableCell>
                <TableCell>{row.role}</TableCell>
                <TableCell>{row.created}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Sample>
      <Sample label="Chart, cột theo ngày" className="w-full max-w-xl">
        <ChartContainer config={CONFIG} className="aspect-auto h-48 w-full">
          <BarChart accessibilityLayer data={DAYS} margin={{ left: 0, right: 0, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            <Bar dataKey="value" fill="var(--color-value)" radius={4} />
          </BarChart>
        </ChartContainer>
      </Sample>
    </ShowcaseSection>
  )
}
