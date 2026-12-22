import { FolderOpenIcon, InfoIcon, MoreHorizontalIcon, Volume2Icon, WifiOffIcon } from 'lucide-react'
import { useState } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetList, SheetTitle, SheetTrigger, sheetRowClassName } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toast } from '@/components/ui/toast'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { ConfirmDialog } from '@/shared/ui'

import { SAMPLE } from './showcase-samples'
import { Sample, ShowcaseSection } from './showcase-section'

function Overlays() {
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="flex flex-wrap items-start gap-6">
      <Sample label="AlertDialog">
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="outline" />}>{SAMPLE.dialogTitle}</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{SAMPLE.dialogTitle}</AlertDialogTitle>
              <AlertDialogDescription>{SAMPLE.dialogBody}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{SAMPLE.cancel}</AlertDialogCancel>
              <AlertDialogAction variant="destructive">{SAMPLE.confirm}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Sample>
      <Sample label="ConfirmDialog (shared/ui), đang chạy">
        <Button variant="outline" onClick={() => setConfirming(true)}>
          {SAMPLE.confirm}
        </Button>
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={SAMPLE.dialogTitle}
          description={SAMPLE.dialogBody}
          confirmLabel={SAMPLE.confirm}
          cancelLabel={SAMPLE.cancel}
          onConfirm={() => setConfirming(false)}
          destructive
          pending
        />
      </Sample>
      <Sample label="DropdownMenu">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="quiet" size="icon" aria-label={SAMPLE.open} />}>
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuGroup>
              {SAMPLE.menu.map((item, index) => (
                <DropdownMenuItem key={item} variant={index === SAMPLE.menu.length - 1 ? 'destructive' : 'default'}>
                  {item}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </Sample>
      <Sample label="Sheet">
        <Sheet>
          <SheetTrigger render={<Button variant="outline" />}>{SAMPLE.sheetTitle}</SheetTrigger>
          <SheetContent closeLabel={SAMPLE.close}>
            <SheetHeader>
              <SheetTitle>{SAMPLE.longLabel}</SheetTitle>
              <SheetDescription>{SAMPLE.sheetBody}</SheetDescription>
            </SheetHeader>
            <SheetBody>
              <SheetList>
                <Button variant="quiet" className={sheetRowClassName}>
                  {SAMPLE.shortLabel}
                </Button>
                <Button variant="quiet" className={sheetRowClassName}>
                  {SAMPLE.longLabel}
                </Button>
              </SheetList>
            </SheetBody>
          </SheetContent>
        </Sheet>
      </Sample>
      <Sample label="Tooltip">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger render={<Button variant="quiet" size="icon" aria-label={SAMPLE.tooltip} />}>
              <Volume2Icon />
            </TooltipTrigger>
            <TooltipContent>{SAMPLE.tooltip}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </Sample>
      <Sample label="toast.add">
        <Button variant="secondary" onClick={() => toast.add({ title: SAMPLE.toastTitle, description: SAMPLE.toastBody, type: 'success' })}>
          {SAMPLE.toastTitle}
        </Button>
      </Sample>
      <Sample label="toast.add + actionProps">
        <Button variant="secondary" onClick={() => toast.add({ title: SAMPLE.toastActionTitle, description: SAMPLE.toastActionBody, type: 'info', timeout: 0, actionProps: { children: SAMPLE.toastAction } })}>
          {SAMPLE.toastActionTitle}
        </Button>
      </Sample>
    </div>
  )
}

export function ShowcaseFeedback() {
  return (
    <>
      <ShowcaseSection id="feedback" title="Alert, Empty, Skeleton, Spinner, Progress, Separator">
        <div className="grid gap-6 md:grid-cols-2">
          <Alert>
            <InfoIcon />
            <AlertTitle>{SAMPLE.alertTitle}</AlertTitle>
            <AlertDescription>{SAMPLE.alertBody}</AlertDescription>
          </Alert>
          <Alert variant="destructive">
            <WifiOffIcon />
            <AlertTitle>{SAMPLE.longLabel}</AlertTitle>
            <AlertDescription>{SAMPLE.unbroken}</AlertDescription>
          </Alert>
          <Alert variant="destructive">
            <AlertTitle>{SAMPLE.alertTitle}</AlertTitle>
            <AlertDescription>{SAMPLE.alertBody}</AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm">{SAMPLE.shortLabel}</Button>
            </AlertAction>
          </Alert>
          <Alert>
            <WifiOffIcon />
            <AlertTitle>{SAMPLE.longLabel}</AlertTitle>
            <AlertDescription>{SAMPLE.alertBody}</AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm">{SAMPLE.shortLabel}</Button>
            </AlertAction>
          </Alert>
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderOpenIcon />
              </EmptyMedia>
              <EmptyTitle>{SAMPLE.emptyTitle}</EmptyTitle>
              <EmptyDescription>{SAMPLE.emptyBody}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button size="lg">{SAMPLE.shortLabel}</Button>
            </EmptyContent>
          </Empty>
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-11" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
            <Spinner label={SAMPLE.shortLabel} />
            <Progress value={0} aria-label={SAMPLE.shortLabel} />
            <Progress value={45} aria-label={SAMPLE.shortLabel} />
            <Progress value={100} aria-label={SAMPLE.shortLabel} />
            <Progress value={25} secondaryValue={75} aria-label="Đã thuộc 25%, đang học 75%">
              <span className="w-full text-muted-foreground type-meta">Đã thuộc 25% · Đang học 75%</span>
            </Progress>
            <Progress value={0} secondaryValue={100} aria-label="Đã thuộc 0%, đang học 100%">
              <span className="w-full text-muted-foreground type-meta">Đã thuộc 0% · Đang học 100%</span>
            </Progress>
            <Separator />
          </div>
        </div>
      </ShowcaseSection>
      <ShowcaseSection id="table" title="Table" note="Bảng dữ liệu ngắn (xem trước khi nhập thẻ); bảng có lọc và phân trang của admin dựng trên nó.">
        <Table>
          <TableCaption>{SAMPLE.shortLabel}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{SAMPLE.shortLabel}</TableHead>
              <TableHead scope="col">{SAMPLE.longLabel}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>{SAMPLE.shortLabel}</TableCell>
              <TableCell className="whitespace-normal">{SAMPLE.unbroken}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>{SAMPLE.shortLabel}</TableCell>
              <TableCell className="whitespace-normal">{SAMPLE.longLabel}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </ShowcaseSection>
      <ShowcaseSection id="overlay" title="AlertDialog, DropdownMenu, Sheet, Tooltip, Toast" note="Mở bằng nút thật; hộp xác nhận mất dữ liệu là ConfirmDialog của shared/ui.">
        <Overlays />
      </ShowcaseSection>
    </>
  )
}
