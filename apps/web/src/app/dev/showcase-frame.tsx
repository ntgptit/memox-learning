import { Link } from '@tanstack/react-router'
import { BellIcon, ChevronLeftIcon, SearchIcon } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button, buttonVariants } from '@/components/ui/button'
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from '@/components/ui/sidebar'
import { Logo, NotificationDot, PhoneBar, PhoneBarTitle, TabBar, TabBarItemContent, tabBarLinkVariants, TopBar, TopBarNav, topBarLinkVariants, topBarSearchVariants } from '@/shared/ui'

import { AREA_ICON } from '../shell/area-icons'
import { PHONE_TAB_AREAS, topBarAreas } from '../shell/nav-map'

import { SAMPLE } from './showcase-samples'
import { Sample, ShowcaseSection } from './showcase-section'

const AREA_NAME = { study: 'Học', decks: 'Bộ thẻ', exams: 'Luyện thi', ebooks: 'Sách', stories: 'Truyện', read: 'Đọc', classes: 'Lớp học', teach: 'Giảng dạy' } as const
const ADMIN_PAGES = ['Tổng quan', 'Người dùng', 'Hỗ trợ', 'Đề thi', 'Nhật ký lỗi'] as const

function Bell() {
  return (
    <Link to="/dev" aria-label="Thông báo: 9+ chưa xem" className={buttonVariants({ variant: 'quiet', size: 'icon', className: 'relative' })}>
      <BellIcon aria-hidden="true" />
      <NotificationDot />
    </Link>
  )
}

function Account() {
  return (
    <Button variant="quiet" size="icon" aria-label="Tài khoản">
      <Avatar size="lg">
        <AvatarFallback>M</AvatarFallback>
      </Avatar>
    </Button>
  )
}

export function ShowcaseFrame() {
  return (
    <ShowcaseSection id="frame" title="Khung app" note="Máy tính: thanh trên 64 px (hiện từ 48rem). Điện thoại: thanh trên 52 px và năm tab 64 px. Trạng thái xấu nhất: người dạy (bảy khu), chuông 9+, tên trang dài.">
      <div className="flex flex-col gap-6 overflow-hidden rounded-3xl border border-border bg-background">
        <TopBar className="static">
          <Link to="/dev" aria-label="Về trang Học" className="rounded-2xl">
            <Logo />
          </Link>
          <TopBarNav aria-label="Điều hướng mẫu, máy tính">
            {topBarAreas(true).map((area) => (
              <Link key={area.id} to="/dev" className={topBarLinkVariants({ active: area.id === 'decks' })}>
                {AREA_NAME[area.id]}
              </Link>
            ))}
          </TopBarNav>
          <Link to="/dev" className={topBarSearchVariants()}>
            <SearchIcon aria-hidden="true" className="size-4.5 shrink-0" />
            {SAMPLE.search}
          </Link>
          <div className="ml-auto flex items-center gap-1 xl:ml-0">
            <Link to="/dev" aria-label="Tìm kiếm" className={buttonVariants({ variant: 'quiet', size: 'icon', className: 'xl:hidden' })}>
              <SearchIcon aria-hidden="true" />
            </Link>
            <Bell />
            <Account />
          </div>
        </TopBar>
        <PhoneBar className="static">
          <Button variant="quiet" size="icon" className="-ml-3" aria-label="Quay lại">
            <ChevronLeftIcon aria-hidden="true" />
          </Button>
          <PhoneBarTitle>{SAMPLE.longLabel}</PhoneBarTitle>
          <Link to="/dev" aria-label="Tìm kiếm" className={buttonVariants({ variant: 'quiet', size: 'icon' })}>
            <SearchIcon aria-hidden="true" />
          </Link>
          <Bell />
          <Account />
        </PhoneBar>
        <PhoneBar className="static">
          <Link to="/dev" aria-label="Về trang Học" className="mr-auto rounded-2xl">
            <Logo />
          </Link>
          <Link to="/dev" aria-label="Tìm kiếm" className={buttonVariants({ variant: 'quiet', size: 'icon' })}>
            <SearchIcon aria-hidden="true" />
          </Link>
          <Bell />
          <Account />
        </PhoneBar>
        <PhoneBar className="static">
          <PhoneBarTitle root>Bộ thẻ</PhoneBarTitle>
          <Bell />
          <Account />
        </PhoneBar>
        <TabBar aria-label="Điều hướng mẫu, điện thoại" className="static">
          {PHONE_TAB_AREAS.map((area) => (
            <Link key={area.id} to="/dev" className={tabBarLinkVariants({ active: area.id === 'decks' })}>
              <TabBarItemContent icon={AREA_ICON[area.id]} label={AREA_NAME[area.id]} active={area.id === 'decks'} />
            </Link>
          ))}
        </TabBar>
      </div>
      <Sample label="Sidebar (site quản trị)">
        <div className="w-fit overflow-hidden rounded-3xl border border-border">
          <SidebarProvider className="min-h-0 w-auto">
            <Sidebar collapsible="none">
              <SidebarContent>
                <nav aria-label="Điều hướng mẫu, quản trị">
                  <SidebarGroup>
                    <SidebarGroupLabel>Người dùng và tổ chức</SidebarGroupLabel>
                    <SidebarGroupContent>
                      <SidebarMenu>
                        {ADMIN_PAGES.map((page, index) => (
                          <SidebarMenuItem key={page}>
                            <SidebarMenuButton isActive={index === 1} render={<Link to="/dev" />}>
                              {page}
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        ))}
                      </SidebarMenu>
                    </SidebarGroupContent>
                  </SidebarGroup>
                </nav>
              </SidebarContent>
            </Sidebar>
          </SidebarProvider>
        </div>
      </Sample>
    </ShowcaseSection>
  )
}
