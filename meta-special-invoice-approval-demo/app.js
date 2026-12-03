'use strict';

const types = {special:'专票申请', refund:'退款申请'};
const statuses = {pending:'处理中', passed:'审批通过，办理成功', rejected:'已驳回'};
const store = {name:'港汇广场店', code:'SH001'};
const orderSamples = [
  {id:'CS202612010001', store, time:'2026-12-01 10:18:36', amount:800000, available:740000,
    items:[['经典托特包','黑色 ｜ 中号',1,680000],['金属挂饰','金色',2,120000]],
    payments:[['支付宝',800000]], refund:60000},
  {id:'CS202612010009', store, time:'2026-12-01 14:24:20', amount:730000, available:230000,
    items:[['经典托特包','黑色 ｜ 中号',1,200000],['真丝丝巾','米白',1,50000],['旅行手提包','深灰',1,450000],['金属挂饰','金色',1,30000]],
    payments:[['支付宝',700000],['礼品卡',30000]], refund:480000},
  {id:'CS202612010010', store, time:'2026-12-01 14:28:10', amount:148000, available:148000,
    items:[['皮革钱包','黑色',1,148000]], payments:[['支付宝',148000]]},
  {id:'CS202611290008', store, time:'2026-11-29 15:25:02', amount:16800, available:15600,
    items:[['圆珠笔套装','黑色',1,16800]], payments:[['微信支付',15600],['礼品卡',1200]]},
  {id:'CS202611290012', store, time:'2026-11-29 19:21:10', amount:56000, available:56000,
    items:[['皮革卡套','棕色',2,56000]], payments:[['微信支付',56000]]},
];
const buyer = {name:'上海启程商贸有限公司', taxId:'91310104MA1FR8C3XH'};
const records = [
  {id:'9818261202000001356',type:'special',status:'pending',orders:[orderSamples[0],orderSamples[1]],
    applicant:'李晓',org:store.name,started:'2026-12-02 10:18:36',reviewer:'陈敏',reviewOrg:'澄禾零售',
    buyer:{...buyer,bank:'招商银行上海分行',account:'6225 **** **** 0132',address:'上海市徐汇区虹桥路 1 号'},
    content:'商品明细',reason:'客户对公采购，申请将两笔订单合并开具专票。',remark:'企业采购报销',
    attachments:[
      {src:'assets/transfer-sample-1.png',title:'转账凭证 1'},
      {src:'assets/transfer-sample-2.png',title:'转账凭证 2'},
    ]},
  {id:'9818261202000001322',type:'special',status:'passed',orders:[orderSamples[2]],
    applicant:'李晓',org:store.name,started:'2026-12-02 09:36:18',handledBy:'陈敏',reviewOrg:'澄禾零售',finished:'2026-12-02 09:54:08',
    buyer,content:'商品明细',reason:'客户对公采购，申请开具专票。'},
  {id:'981710178105450496',type:'special',status:'passed',orders:[orderSamples[3]],
    applicant:'周悦',org:store.name,started:'2026-11-30 16:05:45',handledBy:'陈敏',reviewOrg:'澄禾零售',finished:'2026-11-30 16:16:00',
    buyer,content:'商品明细',reason:'企业采购开具专票。'},
  {id:'9818261130000001168',type:'special',status:'rejected',orders:[orderSamples[3],orderSamples[4]],
    applicant:'周悦',org:store.name,started:'2026-11-30 15:11:04',handledBy:'陈敏',reviewOrg:'澄禾零售',finished:'2026-11-30 15:32:42',
    buyer,content:'商品明细',reason:'客户申请合并开具专票。',opinion:'请补充对公转账凭证。'},
  {id:'9818261130000001118',type:'refund',status:'passed',orders:[orderSamples[4]],
    applicant:'林舟',org:store.name,started:'2026-11-30 13:19:45',handledBy:'陈敏',reviewOrg:'澄禾零售',finished:'2026-11-30 13:25:45',
    payment:'微信支付',refund:56000,reason:'顾客退货退款。'},
];

const query = document.querySelector('#query-form');
const tableBody = document.querySelector('#approval-rows');
const resultCount = document.querySelector('#result-count');
const exportButton = document.querySelector('#export-data');
const workspace = document.querySelector('#drawer-workspace');
const approvalPanel = document.querySelector('#approval-panel');
const approvalBody = document.querySelector('#approval-body');
const relatedPanel = document.querySelector('#related-panel');
const relatedBody = document.querySelector('#related-body');
const relatedTitle = document.querySelector('#related-title');
const relatedClose = relatedPanel.querySelector('[data-action="close-related"]');
const orderPanel = document.querySelector('#order-panel');
const orderBody = document.querySelector('#order-body');
const imagePreview = document.querySelector('#attachment-preview');
const previewImage = document.querySelector('#attachment-image');
const previewCounter = document.querySelector('#attachment-position');
const previewNavigation = document.querySelector('#attachment-navigation');
const narrowViewport = window.matchMedia('(max-width: 680px)');

const format = new Intl.NumberFormat('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2});
const money = cents => (cents<0?'−':'')+'¥'+format.format(Math.abs(cents)/100);
const esc = value => String(value??'').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[char]);
const total = (record,key) => record.orders.reduce((sum,order)=>sum+order[key],0);
const field = (label,value) => [label,esc(value)];
const fields = values => '<dl class="drawer-fields">'+values.map(([label,value])=>
  `<div><dt>${esc(label)}</dt><dd>${value}</dd></div>`
).join('')+'</dl>';
const card = (title,body,classes='') => `<section class="drawer-card ${classes}">${title?`<h3>${esc(title)}</h3>`:''}${body}</section>`;
const link = (label,action,value='',classes='') =>
  `<button type="button" class="link-button ${classes}" data-action="${action}" data-value="${esc(value)}">${esc(label)}</button>`;

let visibleRecords = records;
let activeRecord;
let relatedTrigger;
let orderTrigger;
let previewTrigger;
let imageIndex = 0;

function summary(record) {
  if(record.type==='refund')return ['退款方式　'+record.payment,'退款金额　'+money(-record.refund),'退款原因　'+record.reason];
  return ['订单笔数　'+record.orders.length+' 笔','订单合计金额　'+money(total(record,'amount')),'申请原因　'+record.reason];
}

function renderTable() {
  tableBody.innerHTML=visibleRecords.map(record=>`<tr>
    <td>${esc(record.id)}</td><td>${types[record.type]}</td>
    <td>${summary(record).map(line=>`<p>${esc(line)}</p>`).join('')}</td>
    <td>${esc(record.applicant)}<p class="subtle">${esc(record.org)}</p></td>
    <td>${esc(record.started)}</td><td>${esc(record.reviewer||'—')}</td><td>${esc(record.finished||'—')}</td>
    <td class="status-${record.status}">${record.status==='passed'?'审批通过':statuses[record.status]}</td>
    <td><button class="link-button" type="button" data-action="approval" data-value="${record.id}" aria-label="查看${types[record.type]} ${record.id} 的详情">详情</button></td>
  </tr>`).join('')||'<tr><td colspan="9" class="no-results">暂无符合条件的审批数据</td></tr>';
  resultCount.textContent='共 '+visibleRecords.length+' 条';
  exportButton.disabled=!visibleRecords.length;
}

function filterRecords() {
  const form = new FormData(query);
  const criteria = Object.fromEntries([...form].map(([key,value])=>[key,value.trim()]));
  visibleRecords=records.filter(record=>
    (!criteria.type||record.type===criteria.type) &&
    (!criteria.status||record.status===criteria.status) &&
    record.id.includes(criteria.number) &&
    record.applicant.includes(criteria.applicant) &&
    (record.reviewer||'').includes(criteria.reviewer) &&
    (!criteria.submitted||record.started.startsWith(criteria.submitted)) &&
    (!criteria.finished||(record.finished||'').startsWith(criteria.finished))
  );
  renderTable();
}

function chooseFilter(control,value) {
  control.querySelector('input').value=value;
  control.classList.toggle('has-value',Boolean(value));
  let selected;
  for(const option of control.querySelectorAll('[data-choice]')){
    const matches=option.dataset.choice===value;
    option.setAttribute('aria-pressed',String(matches));
    if(matches)selected=option;
  }
  const label=control.dataset.filter==='type'?'审批类型':'审批状态';
  control.querySelector('summary span').textContent=value?label+'　'+selected.textContent:label;
  control.open=false;
}

function orderFields(order) {
  return [
    ['订单号',link(order.id,'order',order.id)],
    field('订单金额',money(order.amount)),
    field('门店名称',order.store.name),
    field('门店号',order.store.code),
    field('下单时间',order.time),
  ];
}

function approvalInfo(record) {
  if(record.type==='refund')return [field('退款方式',record.payment),field('退款金额',money(-record.refund)),field('退款原因',record.reason)];
  const info=[field('购方名称',record.buyer.name),field('购方税号',record.buyer.taxId)];
  const optional=[['购方开户银行','bank'],['购方银行账号','account'],['购方地址','address'],['购方电话','phone']];
  for(const [label,key] of optional){
    if(record.buyer[key])info.push(field(label,record.buyer[key]));
  }
  if(record.remark)info.push(field('发票备注',record.remark));
  info.push(field('申请原因',record.reason));
  if(record.attachments?.length){
    const thumbnails=record.attachments.map(({src,title},index)=>`<button type="button" class="attachment-thumb"
      data-action="attachment" data-value="${index}" aria-label="查看${esc(title)}大图" aria-haspopup="dialog">
      <img src="${esc(src)}" alt="${esc(title)}" width="76" height="76" loading="lazy">
    </button>`).join('');
    info.push(['补充图片',`<div class="attachment-gallery">${thumbnails}</div>`]);
  }
  return info;
}

function timeline(record) {
  const completed=Boolean(record.finished);
  const approver=record.handledBy||record.reviewer;
  const result=record.status==='passed'?'审批通过':statuses[record.status];
  return `<div class="timeline">
    <div class="timeline-item">
      <div class="timeline-top"><strong>发起人</strong><time>${esc(record.started)}</time></div>
      <p>${esc(record.applicant)}</p><p><span class="subtle">所属门店</span>　${esc(record.org)}</p>
    </div>
    <div class="timeline-item status-${record.status}">
      <div class="timeline-top"><strong>审批人</strong>${completed?`<time>${esc(record.finished)}</time>`:''}</div>
      <p>${esc(approver)}　<span class="status-${record.status}">${result}</span></p>
      <p><span class="subtle">所属品牌</span>　${esc(record.reviewOrg)}</p>
      ${record.opinion?`<p><span class="subtle">审批意见</span>　${esc(record.opinion)}</p>`:''}
    </div>
  </div>`;
}

function openApproval(record) {
  activeRecord=record;
  const orders=record.type==='special'?[
    ['订单笔数',link(record.orders.length+' 笔','orders','','orders-count')],
    field('订单合计金额',money(total(record,'amount'))),
    field('预计开票金额',money(total(record,'available'))),
  ]:orderFields(record.orders[0]);
  const overview=`<div class="request-number"><span>申请编号</span><span>${esc(record.id)}</span></div>
    <p class="status-${record.status}">${statuses[record.status]}</p>`;
  approvalBody.innerHTML=card(types[record.type],overview)+card('订单信息',fields(orders))+
    card('审批详情',fields(approvalInfo(record)))+card('',timeline(record));
  approvalBody.scrollTop=0;
  workspace.showModal();
}

function maintainDrawerFocus() {
  const relatedOpen=workspace.classList.contains('is-related');
  const orderOpen=workspace.classList.contains('is-order');
  approvalPanel.inert=relatedOpen&&narrowViewport.matches;
  relatedPanel.inert=!relatedOpen||(orderOpen&&narrowViewport.matches);
  orderPanel.inert=!orderOpen;
}

function showRelated(title,body) {
  workspace.classList.remove('is-order');
  relatedTitle.textContent=title;
  relatedClose.setAttribute('aria-label','关闭'+title);
  relatedBody.innerHTML=body;
  if(!workspace.classList.contains('is-related')){
    relatedTrigger=document.activeElement;
    workspace.classList.add('is-related');
  }
  maintainDrawerFocus();
  relatedBody.scrollTop=0;
  relatedClose.focus({preventScroll:true});
}

function showOrders() {
  const orders=activeRecord.orders;
  const cards=orders.map(order=>card('',fields(orderFields(order)),'order-card')).join('');
  showRelated('关联订单',`<p class="related-count">共 ${orders.length} 笔订单</p>`+cards);
}

function orderDetail(order) {
  const info=[
    field('订单号',order.id),field('门店名称',order.store.name),
    field('门店号',order.store.code),field('下单时间',order.time),
  ];
  const products=order.items.map(([name,spec,quantity,amount])=>`<li>
    <span><strong>${esc(name)}</strong><span class="order-product-spec">${esc(spec)}</span></span>
    <strong>${quantity}</strong><strong>${money(amount)}</strong>
  </li>`).join('');
  const productInfo=`<ul class="order-products">${products}</ul><p class="order-detail-total">订单合计 <strong>${money(order.amount)}</strong></p>`;
  const paymentInfo=order.payments.map(([channel,amount])=>field(channel,money(amount)));
  if(order.refund)paymentInfo.push(field('已退款',money(-order.refund)));
  return card('订单信息',fields(info),'order-card order-detail-card')+
    card('商品信息',productInfo)+card('支付方式',fields(paymentInfo),'order-card order-detail-card');
}

function showOrder(order,trigger) {
  const detail=orderDetail(order);
  if(!relatedBody.contains(trigger)){
    showRelated('订单详情',detail);
    return;
  }
  orderTrigger=trigger;
  orderBody.innerHTML=detail;
  orderBody.scrollTop=0;
  workspace.classList.add('is-order');
  maintainDrawerFocus();
  orderPanel.querySelector('[data-action="close-order"]').focus({preventScroll:true});
}

function closeOrder() {
  workspace.classList.remove('is-order');
  maintainDrawerFocus();
  orderTrigger?.focus({preventScroll:true});
}

function closeRelated() {
  workspace.classList.remove('is-related','is-order');
  maintainDrawerFocus();
  relatedTrigger?.focus({preventScroll:true});
}

function closeTopDrawer() {
  if(workspace.classList.contains('is-order'))closeOrder();
  else if(workspace.classList.contains('is-related'))closeRelated();
  else workspace.close();
}

function renderPreviewImage() {
  const images=activeRecord.attachments;
  const image=images[imageIndex];
  previewImage.src=image.src;
  previewImage.alt=image.title;
  previewCounter.textContent=`${imageIndex+1} / ${images.length}`;
  previewNavigation.hidden=images.length===1;
}

function stepPreview(direction) {
  const count=activeRecord.attachments.length;
  imageIndex=(imageIndex+direction+count)%count;
  renderPreviewImage();
}

function exportSpecialApplications(records) {
  const columns=[
    ['审批编号',r=>r.id,23], ['审批类型',r=>types[r.type],13], ['审批状态',r=>r.status==='passed'?'审批通过':statuses[r.status],13],
    ['发起时间',r=>r.started,21], ['完成时间',r=>r.finished,21], ['发起人',r=>r.applicant,10],
    ['发起人组织类型',()=> '门店',17], ['发起人组织名称',r=>r.org,17],
    ['当前审批人',r=>r.reviewer,13], ['历史处理人',r=>r.handledBy,13], ['处理记录',r=>r.opinion,24],
    ['门店名',r=>r.orders[0].store.name,16], ['门店号',r=>r.orders[0].store.code,12],
    ['订单笔数',r=>r.orders.length,12], ['订单合计金额',r=>total(r,'amount')/100,16], ['预计开票金额',r=>total(r,'available')/100,16],
    ['购方名称',r=>r.buyer.name,26], ['购方税号',r=>r.buyer.taxId,22], ['开户银行',r=>r.buyer.bank,19],
    ['银行账号',r=>r.buyer.account,22], ['地址',r=>r.buyer.address,24], ['电话',r=>r.buyer.phone,16],
    ['开票内容',r=>r.content,16], ['申请原因',r=>r.reason,38],
  ];
  for(let i=0;i<20;i++){
    columns.push(['订单号-'+(i+1),r=>r.orders[i]?.id,22], ['下单时间-'+(i+1),r=>r.orders[i]?.time,21]);
  }
  const rows=[columns.map(([label])=>label),...records.map(record=>columns.map(([,read])=>read(record)??''))];
  const workbook=XLSX.utils.book_new();
  const sheet=XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols']=columns.map(([, , width])=>({wch:width}));
  for(let i=2;i<=rows.length;i++){
    for(const col of ['O','P'])sheet[col+i].z='0.00';
  }
  XLSX.utils.book_append_sheet(workbook,sheet,'Sheet0');
  XLSX.writeFile(workbook,'专票申请数据导出.xlsx');
}

function exportRecords() {
  if(visibleRecords.length && visibleRecords.every(record=>record.type==='special')){
    exportSpecialApplications(visibleRecords);
    return;
  }
  const columns=[['审批编号',record=>record.id],['审批类型',record=>types[record.type]],['摘要',record=>summary(record).join(' / ')],
    ['发起人',record=>record.applicant],['发起时间',record=>record.started],['当前审批人',record=>record.reviewer||''],
    ['完成时间',record=>record.finished||''],['状态',record=>statuses[record.status]]];
  if(visibleRecords.some(record=>record.type==='special')){
    columns.push(['订单笔数',record=>record.type==='special'?record.orders.length:''],
      ['订单合计金额',record=>record.type==='special'?money(total(record,'amount')):''],
      ...Array.from({length:20},(_,index)=>[
        '订单号 '+(index+1),record=>record.type==='special'?(record.orders[index]?.id||''):'',
      ]));
  }
  const rows=[columns.map(([label])=>label),...visibleRecords.map(record=>columns.map(([,read])=>read(record)))];
  const csv=rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8;'}));
  const download=document.createElement('a');
  download.href=url;
  download.download='审批数据.csv';
  download.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

query.addEventListener('click',event=>{
  const choice=event.target.closest('[data-choice]');
  if(!choice)return;
  const select=choice.closest('.query-select');
  chooseFilter(select,choice.dataset.choice);
  select.querySelector('summary').focus();
});
document.addEventListener('click',event=>{
  for(const select of query.querySelectorAll('.query-select[open]')){
    if(!select.contains(event.target))select.open=false;
  }
});
query.addEventListener('change',event=>{
  if(event.target.type==='date')event.target.classList.toggle('has-value',Boolean(event.target.value));
});
query.addEventListener('submit',event=>{event.preventDefault();filterRecords();});
query.addEventListener('reset',()=>{
  for(const select of query.querySelectorAll('.query-select'))chooseFilter(select,'');
  for(const input of query.querySelectorAll('input[type="date"]'))input.classList.remove('has-value');
  visibleRecords=records;
  renderTable();
});
exportButton.addEventListener('click',exportRecords);
tableBody.addEventListener('click',event=>{
  const button=event.target.closest('[data-action="approval"]');
  if(button)openApproval(records.find(record=>record.id===button.dataset.value));
});
workspace.addEventListener('click',event=>{
  const button=event.target.closest('[data-action]');
  if(event.target===workspace)closeTopDrawer();
  if(!button)return;
  switch(button.dataset.action){
    case 'close-approval': workspace.close();break;
    case 'close-related': closeRelated();break;
    case 'close-order': closeOrder();break;
    case 'orders': showOrders();break;
    case 'order': showOrder(activeRecord.orders.find(order=>order.id===button.dataset.value),button);break;
    case 'attachment':
      imageIndex=Number(button.dataset.value);
      previewTrigger=button;
      renderPreviewImage();
      imagePreview.showModal();
      break;
  }
});
workspace.addEventListener('cancel',event=>{
  if(!workspace.classList.contains('is-related'))return;
  event.preventDefault();
  closeTopDrawer();
});
workspace.addEventListener('close',()=>{
  workspace.classList.remove('is-related','is-order');
  maintainDrawerFocus();
});
narrowViewport.addEventListener('change',maintainDrawerFocus);
previewNavigation.addEventListener('click',event=>{
  const control=event.target.closest('[data-direction]');
  if(control)stepPreview(Number(control.dataset.direction));
});
imagePreview.addEventListener('click',event=>{if(event.target===imagePreview)imagePreview.close();});
imagePreview.addEventListener('close',()=>previewTrigger?.focus({preventScroll:true}));
imagePreview.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
    event.preventDefault();
    imagePreview.close();
    return;
  }
  if(previewNavigation.hidden||!['ArrowLeft','ArrowRight'].includes(event.key))return;
  event.preventDefault();
  stepPreview(event.key==='ArrowLeft'?-1:1);
});
for(const select of query.querySelectorAll('.query-select'))chooseFilter(select,'');
renderTable();
