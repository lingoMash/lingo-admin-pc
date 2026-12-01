/** 知识库原型假数据：固定路由阶段使用，后端接入后替换为接口数据 */
export type SpaceType = 'personal' | 'department' | 'company'

export type DocStatus = 'indexed' | 'parsing' | 'failed'

export interface FolderNode {
  [key: string]: unknown
  key: string
  label: string
  count: number
  children?: FolderNode[]
}

export interface DocRow {
  key: string
  folderKey: string
  title: string
  type: string
  status: DocStatus
  updatedAt: string
}

export interface FolderSummary {
  text: string
  docs: number
  chunks: number
  compiledAt: string
  compiled: boolean
}

export interface SpaceMeta {
  owner: string
  tag: string
  visibility: string
  manager: string
}

export interface KnowledgeDraft {
  name: string
  visibility: SpaceType
  deptId: number | null
  description: string
}

export const spaceTabs: Array<{ value: SpaceType, label: string, count: number }> = [
  { value: 'personal', label: '个人', count: 6 },
  { value: 'department', label: '部门', count: 12 },
  { value: 'company', label: '公司', count: 4 },
]

export const spaceLabels: Record<SpaceType, SpaceMeta> = {
  personal: {
    owner: '个人 · 我的知识库',
    tag: '仅自己',
    visibility: '仅自己',
    manager: '我',
  },
  department: {
    owner: '部门 · 售后部',
    tag: '部门可见',
    visibility: '售后部及下级',
    manager: '张敏',
  },
  company: {
    owner: '公司 · 全公司',
    tag: '公司可见',
    visibility: '全公司',
    manager: '知识运营组',
  },
}

export const defaultFolderBySpace: Record<SpaceType, string> = {
  personal: 'p-notes-repair',
  department: 'd-manual-board',
  company: 'c-policy-hr',
}

export const folderTrees: Record<SpaceType, FolderNode[]> = {
  personal: [
    {
      key: 'p-notes',
      label: '我的笔记',
      count: 3,
      children: [
        { key: 'p-notes-repair', label: '维修记录', count: 2 },
        { key: 'p-notes-temp', label: '临时草稿', count: 1 },
      ],
    },
    { key: 'p-todo', label: '待办与复盘', count: 2 },
  ],
  department: [
    {
      key: 'd-manual',
      label: '售后手册',
      count: 8,
      children: [
        {
          key: 'd-manual-trouble',
          label: '故障排查',
          count: 6,
          children: [
            { key: 'd-manual-board', label: '主板故障', count: 4 },
            { key: 'd-manual-power', label: '电源模块', count: 2 },
          ],
        },
        { key: 'd-manual-parts', label: '备件管理', count: 2 },
      ],
    },
    { key: 'd-ticket', label: '工单流程', count: 2 },
    { key: 'd-training', label: '培训资料', count: 1 },
  ],
  company: [
    {
      key: 'c-policy',
      label: '公司制度',
      count: 4,
      children: [
        { key: 'c-policy-hr', label: '人事制度', count: 2 },
        { key: 'c-policy-fin', label: '财务制度', count: 2 },
      ],
    },
    { key: 'c-onboarding', label: '员工手册', count: 2 },
  ],
}

export const docRows: Record<SpaceType, DocRow[]> = {
  personal: [
    {
      key: 'p-1',
      folderKey: 'p-notes-repair',
      title: '主板维修记录 11-26',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-26',
    },
    {
      key: 'p-2',
      folderKey: 'p-notes-repair',
      title: '客户返修复盘',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-19',
    },
    {
      key: 'p-3',
      folderKey: 'p-notes-temp',
      title: '待整理的排查思路',
      type: 'Markdown',
      status: 'parsing',
      updatedAt: '11-29',
    },
    {
      key: 'p-4',
      folderKey: 'p-todo',
      title: '本周待办',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-29',
    },
    {
      key: 'p-5',
      folderKey: 'p-todo',
      title: '月度复盘',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-01',
    },
  ],
  department: [
    {
      key: 'd-1',
      folderKey: 'd-manual-board',
      title: '主板故障排查手册',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-28',
    },
    {
      key: 'd-2',
      folderKey: 'd-manual-board',
      title: '主板型号对照表',
      type: 'XLSX',
      status: 'parsing',
      updatedAt: '11-24',
    },
    {
      key: 'd-3',
      folderKey: 'd-manual-board',
      title: '快速诊断指南',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-25',
    },
    {
      key: 'd-4',
      folderKey: 'd-manual-board',
      title: '接口故障速查',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-20',
    },
    {
      key: 'd-5',
      folderKey: 'd-manual-power',
      title: '电源模块检测清单',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-27',
    },
    {
      key: 'd-6',
      folderKey: 'd-manual-power',
      title: '电源故障案例集',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-18',
    },
    {
      key: 'd-7',
      folderKey: 'd-manual-parts',
      title: '备件库存规则',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-15',
    },
    {
      key: 'd-8',
      folderKey: 'd-manual-parts',
      title: '备件申请流程',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-12',
    },
    {
      key: 'd-9',
      folderKey: 'd-ticket',
      title: '工单升级规则',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-22',
    },
    {
      key: 'd-10',
      folderKey: 'd-ticket',
      title: '工单分类标准',
      type: 'Markdown',
      status: 'failed',
      updatedAt: '11-10',
    },
    {
      key: 'd-11',
      folderKey: 'd-training',
      title: '新员工培训大纲',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-08',
    },
  ],
  company: [
    {
      key: 'c-1',
      folderKey: 'c-policy-hr',
      title: '员工考勤制度',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-20',
    },
    {
      key: 'c-2',
      folderKey: 'c-policy-hr',
      title: '休假与调休规则',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-18',
    },
    {
      key: 'c-3',
      folderKey: 'c-policy-fin',
      title: '报销制度',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-15',
    },
    {
      key: 'c-4',
      folderKey: 'c-policy-fin',
      title: '差旅标准',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-14',
    },
    {
      key: 'c-5',
      folderKey: 'c-onboarding',
      title: '新员工入职手册',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-05',
    },
    {
      key: 'c-6',
      folderKey: 'c-onboarding',
      title: '办公设备领取指南',
      type: 'Markdown',
      status: 'indexed',
      updatedAt: '11-02',
    },
  ],
}

export const defaultSummary: FolderSummary = {
  text: '这个目录还没有概要，点击「重新生成」让 llm_wiki 编译。',
  docs: 0,
  chunks: 0,
  compiledAt: '未编译',
  compiled: false,
}

export const folderSummaries: Record<string, FolderSummary> = {
  'p-notes-repair': {
    text: '按维修日期整理的返修记录，重点记录主板反复重启、供电异常与接口接触问题。',
    docs: 2,
    chunks: 12,
    compiledAt: '11-29 09:30',
    compiled: true,
  },
  'p-notes': {
    text: '个人维修笔记的汇总目录，包含历史记录与尚未整理的排查思路。',
    docs: 3,
    chunks: 20,
    compiledAt: '11-29 09:30',
    compiled: true,
  },
  'p-todo': {
    text: '本周待办、月度复盘与需要持续跟进的事项。',
    docs: 2,
    chunks: 8,
    compiledAt: '11-29 09:00',
    compiled: true,
  },
  'd-manual': {
    text: '售后手册总目录，覆盖故障排查、备件管理与培训资料，是售后团队的主要知识入口。',
    docs: 8,
    chunks: 78,
    compiledAt: '11-29 14:20',
    compiled: true,
  },
  'd-manual-trouble': {
    text: '故障排查目录，按主板、电源与接口三类问题组织，优先收录可复现的定位步骤。',
    docs: 6,
    chunks: 60,
    compiledAt: '11-29 14:20',
    compiled: true,
  },
  'd-manual-board': {
    text: '收录主板类故障的定位与处置步骤，覆盖电源、内存、接口三类问题。建议先读《快速诊断》，再按型号查阅细则。',
    docs: 4,
    chunks: 42,
    compiledAt: '11-29 14:20',
    compiled: true,
  },
  'd-manual-power': {
    text: '电源模块的检测顺序、常见故障码与更换判定标准，附历史案例索引。',
    docs: 2,
    chunks: 18,
    compiledAt: '11-29 14:18',
    compiled: true,
  },
  'd-manual-parts': {
    text: '备件库存、申请与更换流程，说明常见备件的安全库存与审批节点。',
    docs: 2,
    chunks: 16,
    compiledAt: '11-27 16:05',
    compiled: true,
  },
  'd-ticket': {
    text: '工单分类、升级与关闭规则，包含二次返修与跨部门协同的处理边界。',
    docs: 2,
    chunks: 16,
    compiledAt: '11-28 18:05',
    compiled: true,
  },
  'd-training': {
    text: '新员工培训大纲与上手路径，按第一周、第一个月两个阶段组织。',
    docs: 1,
    chunks: 9,
    compiledAt: '11-27 10:12',
    compiled: true,
  },
  'c-policy': {
    text: '公司制度总目录，覆盖人事与财务两类基础制度，供全员检索。',
    docs: 4,
    chunks: 25,
    compiledAt: '11-26 16:40',
    compiled: true,
  },
  'c-policy-hr': {
    text: '考勤、休假与调休规则，说明申请入口、审批链路与异常处理。',
    docs: 2,
    chunks: 14,
    compiledAt: '11-26 16:40',
    compiled: true,
  },
  'c-policy-fin': {
    text: '报销与差旅标准，包含发票要求、额度与审批节点。',
    docs: 2,
    chunks: 11,
    compiledAt: '11-26 16:40',
    compiled: true,
  },
  'c-onboarding': {
    text: '新员工入职第一周需要完成的账号、设备与流程事项。',
    docs: 2,
    chunks: 12,
    compiledAt: '11-25 11:20',
    compiled: true,
  },
}

export function collectFolderKeys(node?: FolderNode): string[] {
  if (!node)
    return []
  return [node.key, ...(node.children ?? []).flatMap(child => collectFolderKeys(child))]
}

export function findFolder(nodes: FolderNode[], key: string): FolderNode | undefined {
  for (const node of nodes) {
    if (node.key === key)
      return node
    const found = node.children ? findFolder(node.children, key) : undefined
    if (found)
      return found
  }
}

export function findFolderPath(nodes: FolderNode[], key: string, trail: string[] = []): string[] {
  for (const node of nodes) {
    const next = [...trail, node.label]
    if (node.key === key)
      return next
    const found = node.children ? findFolderPath(node.children, key, next) : []
    if (found.length > 0)
      return found
  }
  return []
}
