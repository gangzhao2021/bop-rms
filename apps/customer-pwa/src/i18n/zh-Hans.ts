/**
 * Simplified Chinese wording of every customer-facing English text passed to `t()`.
 * Keys are the English source exactly; `{name}` marks an inserted value (Owner 2026-10-23).
 */
export const zhHans: Readonly<Record<string, string>> = Object.freeze({
  " (included in prices)": "（价格已含）",
  " (next day)": "（次日）",
  "until {time}, then {hours}": "营业至 {time}，之后 {hours}",
  "The kitchen has stopped taking orders": "厨房已停止接单",
  "Ordering from your phone is closed now": "现在不能用手机点单",
  "The store closes at {close}.": "门店 {close} 打烊。",
  "The store closes at {close} and opens again {day} at {time}.":
    "门店 {close} 打烊，{day} {time} 再开门。",
  "Look at the menu": "看看菜单",
  "until {time}, then closed for the rest of today": "营业至 {time}，今天之后不再营业",
  " If it isn't paid by {value1}, it is cancelled and nobody is charged.":
    " 如果在 {value1} 前未付款，这一轮会被取消，不会向任何人收费。",
  " seconds.": " 秒后重试。",
  " · new on this version": " · 本版本新增",
  "(opens a map in a new tab)": "（在新标签页打开地图）",
  "Last orders at {time} — {minutes} min left.": "最后点单 {time}，还剩 {minutes} 分钟。",
  "Online pickup ordering is paused for a short while.": "线上自取暂停一会儿。",
  "You can order at the counter, or try again in a few minutes.":
    "可以到柜台点单，或过几分钟再试。",
  "Online pickup ordering is paused until {time}.": "线上自取暂停至 {time}。",
  "You can order at the counter, or come back after {time}.": "可以到柜台点单，或 {time} 后再来。",
  "Ordering from your phone is paused for a short while.": "手机点单暂停一会儿。",
  "Ordering from your phone is paused until {time}.": "手机点单暂停至 {time}。",
  "A staff member can take your order.": "店员可以为您点单。",
  "You can’t place a pickup order from your phone now.": "现在不能用手机下自取单。",

  "(opens in a new tab)": "（在新标签页打开）",
  "A refund on this order was updated.": "这笔订单的退款已更新。",
  "A refund was made to your original payment.": "已退款到您原来的付款方式。",
  "A required choice is missing for this item.": "这件商品缺少一项必选内容。",
  "Add something from the menu before checking out.": "结账前请先从菜单中加点东西。",
  "Add something from the menu to get started.": "先从菜单中加点东西吧。",
  "Add to cart": "加入购物车",
  "Add to your order": "加入订单",
  "Someone at your table changed the cart.": "同桌有人改了购物车。",
  "Someone at your table changed the cart: {changes}.": "同桌有人改了购物车：{changes}。",
  "Staff removed {dishes} from the cart.": "店员已从购物车删除{dishes}。",
  "Choose again": "重新选择",
  "The cart changed, so the dishes you chose to pay for are no longer set aside. Nothing was charged. Choose again what you pay for.":
    "购物车变了，您选要付的菜已不再保留。没有扣款。请重新选择要付哪些菜。",
  "Staff removed {dishes} from the cart, so the dishes you chose to pay for are no longer set aside. Nothing was charged. Choose again what you pay for.":
    "店员已从购物车删除{dishes}，您选要付的菜已不再保留。没有扣款。请重新选择要付哪些菜。",
  "added {dishes}": "加了 {dishes}",
  "removed {dishes}": "删了 {dishes}",
  "{dish} now ×{quantity}": "{dish} 改为 ×{quantity}",
  "; ": "；",
  "Place order again": "再次下单",
  "Join this table first": "请先加入这一桌",
  "Join this table to order and see what your table has ordered.":
    "加入这一桌就能点单，也能看到这桌点了什么。",
  "Join this table first, then add the dish.": "请先加入这一桌，再加这道菜。",
  "Staff have opened this table. Join it, then add the dish again.":
    "店员已经开台。请先加入这一桌，再重新加这道菜。",
  "{name} wasn’t added yet. Join this table, then add it again.":
    "{name}还没加进购物车。请先加入这一桌，再重新加一次。",
  "We couldn’t join you to this table just now. Try again, or ask staff. Your choices are kept here.":
    "暂时无法加入这一桌。请再试一次，或询问店员。您的选择会保留在这里。",
  "You’re paying for round {round}. It goes to the kitchen once it’s paid.":
    "您正在为第 {round} 轮付款，付款后才会送到厨房。",
  "Someone at your table is paying for round {round} now. Your dishes are in it.":
    "同桌有人正在为第 {round} 轮付款，您的菜也在里面。",
  "Someone at your table is paying for round {round} now.": "同桌有人正在为第 {round} 轮付款。",
  "Staff are taking payment for round {round} on the card machine. Your dishes are in it.":
    "店员正在用刷卡机收第 {round} 轮的款，您的菜也在里面。",
  "Staff are taking payment for round {round} on the card machine.":
    "店员正在用刷卡机收第 {round} 轮的款。",
  "Staff are placing round {round}. Your dishes are in it.":
    "店员正在下第 {round} 轮，您的菜也在里面。",
  "Staff are placing round {round}.": "店员正在下第 {round} 轮。",
  "Someone at your table is still placing round {round}.": "同桌有人正在下第 {round} 轮。",
  "Round {round} from someone at your table is waiting for staff to send it to the kitchen.":
    "同桌点的第 {round} 轮正在等店员送到厨房。",
  "Round {round} wasn’t paid, so it wasn’t sent to the kitchen. Add the dishes again to order them.":
    "第 {round} 轮没有付款，所以没有送到厨房。要点这些菜，请重新加入购物车。",
  "Staff didn’t send round {round} to the kitchen. Add the dishes again to order them, or ask staff.":
    "店员没有把第 {round} 轮送到厨房。要点这些菜，请重新加入购物车，或询问店员。",
  "Round {round} wasn’t placed. Add the dishes again to order them.":
    "第 {round} 轮没有下单成功。要点这些菜，请重新加入购物车。",
  "Staff cancelled round {round}. Ask staff if you still want these dishes.":
    "店员取消了第 {round} 轮。如果还想要这些菜，请询问店员。",
  "Round {round} isn’t placed yet. If it still isn’t in a minute, ask staff to check it.":
    "第 {round} 轮还没下单成功。如果一分钟后仍未成功，请让店员帮您查看。",
  "Someone at your table is still placing round {round}. Your dishes are in it.":
    "同桌有人正在下第 {round} 轮，您的菜也在里面。",
  "Round {round} is waiting for staff to send it to the kitchen.":
    "第 {round} 轮正在等店员送到厨房。",
  "Round {round} from someone at your table is waiting for staff to send it to the kitchen. Your dishes are in it.":
    "同桌点的第 {round} 轮正在等店员送到厨房，您的菜也在里面。",
  "This round hasn’t been placed yet. Tap Place order again; it won’t be ordered twice.":
    "这一轮还没下单。请再按一次“再次下单”，不会重复下单。",
  "{dish} ×{quantity}": "{dish} ×{quantity}",
  ", ": "、",
  "Check out with the new total": "用新的合计结账",
  "You already sent these dishes (round {round}).": "这些菜您已经送出（第 {round} 轮）。",
  "These dishes were sent to the kitchen by someone at your table (round {round}).":
    "这些菜已由同桌送去厨房（第 {round} 轮）。",
  "These dishes were paid and sent by someone at your table (round {round}).":
    "这些菜已由同桌付款送出（第 {round} 轮）。",
  "Dishes added since then are still in the cart.": "之后加的菜还在购物车里。",
  "Round {round} was sent by someone at your table.": "第 {round} 轮已由同桌送出。",
  "Staff sent your dishes to the kitchen in round {round}.":
    "店员已把您的菜放在第 {round} 轮送去厨房。",
  "Staff sent round {round} to the kitchen.": "店员已把第 {round} 轮送去厨房。",
  "Staff removed {dish} from the cart.": "店员已从购物车删除{dish}。",
  "Staff removed a dish from the cart.": "店员已从购物车删除一道菜。",
  "We couldn’t add you to the table just now. Please try again.":
    "暂时没能加入这一桌，请再试一次。",
  "If it still doesn’t work, ask staff for help.": "如果还是不行，请找店员帮忙。",
  "Added by a phone that has left this table. Anyone at the table can change or remove it.":
    "由已离开这桌的手机添加，同桌任何人都可以修改或删除。",
  "Added by another guest. Only they can change this item.":
    "由同桌其他客人添加，只有对方可以修改这件商品。",
  "Added to your cart.": "已加入购物车。",
  "Adding the item…": "正在加入…",
  "All listed items have been served.": "列出的商品都已上齐。",
  "All sections": "全部分区",
  "Allergen information": "过敏原信息",
  "Allergen information (all choices)": "过敏原信息（所有选择）",
  "Allergies or a problem with your food?": "有过敏或餐点有问题？",
  "Allergies or accessibility?": "有过敏或需要无障碍协助？",
  "Almost ready": "马上就好",
  Amount: "金额",
  "Amount to pay:": "应付金额：",
  "Amount unavailable": "金额暂不可用",
  "An additional payment was added to this order.": "这笔订单追加了一笔付款。",
  "An authoritative Order reference is available.": "已有可确认的订单编号。",
  "An item in your order has no current price. Ask staff for help.":
    "订单中有商品目前没有价格，请向店员求助。",
  "An item is no longer available in the quantity you chose.": "有商品已没有您选择的数量。",
  "An item or choice in your order is no longer available.": "订单中有商品或选项已不再供应。",
  "An item you ordered sold out.": "您点的一件商品已售罄。",
  "An order opens only on the phone or browser that placed it. If it’s your order, give your order number to a staff member.":
    "订单只能在下单的手机或浏览器上打开。如果这是您的订单，请把订单号告诉店员。",
  "Another guest at your table is paying for this order.": "同桌另一位客人正在为这笔订单付款。",
  "Another guest at your table placed this order": "这笔订单由同桌另一位客人下单",
  "Another guest is checking out": "另一位客人正在结账",
  "Another guest is checking out.": "另一位客人正在结账。",
  "Anyone at your table can start an empty cart to keep ordering. Items that weren’t ordered aren’t copied.":
    "同桌任何人都可以开一个新的空购物车继续点单，尚未下单的商品不会被复制。",
  "Application update ready.": "应用更新已准备好。",
  "Applying application update.": "正在更新应用。",
  "Ask a staff member at": "请询问店员：",
  "To tell the store about an allergy, call them or ask at the counter before you order. The QR code does not record allergy or health information.":
    "如有过敏，请在下单前致电门店或到柜台告诉店员。二维码不会记录过敏或健康信息。",
  "To tell the store about an allergy, ask at the counter before you order. The QR code does not record allergy or health information.":
    "如有过敏，请在下单前到柜台告诉店员。二维码不会记录过敏或健康信息。",
  "Ask a staff member for an accessible ordering option. Tell staff about allergies before ordering; the QR code does not record allergy or health information.":
    "如需其他点单方式，请向店员求助。点单前请告知店员过敏情况；扫码点单不会记录过敏或健康信息。",
  "Ask a staff member if you need help.": "需要帮助请问店员。",
  "Ask a staff member, or the person who joined your table first, for your table's join code and enter it after scanning the table's QR code. Then you can see what your table has ordered.":
    "请向店员或同桌最先加入的人索取入桌码，扫描桌上的二维码后输入，即可查看您这桌点了什么。",
  "Ask staff before ordering. The menu never promises that an item is allergen-free, and staff can take your order another way.":
    "点单前请先询问店员。菜单从不保证任何商品不含过敏原，店员也可以用其他方式帮您点单。",
  "Ask staff for help continuing your order.": "请向店员求助以继续点单。",
  "Ask staff to order in person": "请向店员当面点单",
  "Ask staff, or the person who joined your table first, for the table’s join code. Scanning the table QR code alone does not join the table.":
    "请向店员或同桌最先加入的人索取入桌码。只扫描桌上的二维码并不会加入这一桌。",
  "Automatic checks stopped. Check again or contact the store.":
    "已停止自动检查。请再检查一次或联系门店。",
  "BOP Order": "BOP 点单",
  "Back to checkout": "返回结账",
  "Back to menu": "返回菜单",
  "Back to order status": "返回订单状态",
  "Back to your cart": "返回购物车",
  "Being prepared": "正在制作",
  "Refunded – not provided": "已退款，不提供",
  "{count} of {quantity} refunded – not provided": "{quantity} 份中 {count} 份已退款，不提供",
  "Refunded, nothing to collect": "已退款，无需取餐",
  "The store refunded everything on this order and won’t make it. The money goes back to your original payment.":
    "店家已退回这单的全部餐品，不会再做。钱会退回您原来的付款方式。",
  "Being remade": "正在重做",
  "Being remade · we'll bring it to your table shortly": "正在重做 · 很快送到您的桌上",
  "Being served": "正在上菜",
  "Browse menu": "浏览菜单",
  "Calculating your total…": "正在计算总价…",
  Call: "致电",
  Cancelled: "已取消",
  "Cancelled after your party left.": "您这一桌离开后已取消。",
  "Cancelled by the store": "已被门店取消",
  "Cancelled by the store. ": "已被门店取消。",
  "Cancelled items": "已取消的商品",
  "Cancelled items: a refund of {amount} to your original payment is pending (tax and their share of any tip included).":
    "已取消的商品：{amount} 的退款正在退回您原来的付款方式（含税及相应小费）。",
  "Cancelled items: {amount} refunded to your original payment (tax and their share of any tip included).":
    "已取消的商品：{amount} 已退回您原来的付款方式（含税及相应小费）。",
  "Cancelled items: {amount} refunded to your original payment (tax included).":
    "已取消的商品：{amount} 已退回您原来的付款方式（含税）。",
  "Cancelled items: {amount} refunded to your original payment, including {tip} of the tip.":
    "已取消的商品：{amount} 已退回您原来的付款方式，其中含小费 {tip}。",
  "Cancelled · {refund}{amount}": "已取消 · {refund}{amount}",
  "Cancelled — not paid": "已取消 — 未付款",
  "Card payment isn’t set up at this location yet. Ask staff how to pay.":
    "本店暂未开通在线付款，请询问店员如何付款。",
  "Card · ": "银行卡 · ",
  "Cart actions": "购物车操作",
  "Cart changed": "购物车有变动",
  "Cart closed": "购物车已关闭",
  "Cart expired": "购物车已过期",
  "Cart not found": "找不到购物车",
  "Cart ordering isn’t enabled at this location right now.": "本店暂未开通购物车点单。",
  "Cart replacement not permitted": "不允许替换购物车",
  "Cash, manual card entry, Staff Terminal and raw Provider UI are not offered here.":
    "这里不提供现金、手动输入卡号、员工终端或第三方原始界面付款。",
  "Change your cart": "修改购物车",
  "Change {name} to {left}": "把{name}改为 {left} 份",
  "Check again": "再检查一次",
  "Check payment result": "查看付款结果",
  "Check payment status": "查看付款状态",
  "Check the same payment; do not submit another.": "请查看同一笔付款，不要再次提交。",
  "Updating this page… It will show anything that went through before the connection dropped.":
    "正在更新本页…断网前已完成的操作会显示在这里。",
  "Check your connection and try again. A staff member can also tell you what your table has ordered.":
    "请检查网络后重试。店员也可以告诉您这桌点了什么。",
  "Check your connection, then try again.": "请检查网络后重试。",
  "Check your contact and receipt fields. Enter a mobile number such as 416 555 0123, or include the country code for numbers outside North America.":
    "请检查联系方式和收据信息。手机号请填写如 416 555 0123，北美以外的号码请加国家代码。",
  "Check your payment": "查看您的付款",
  "Checking again automatically…": "正在自动重新检查…",
  "Checking the latest published items…": "正在核对最新发布的商品…",
  "Checking this location": "正在核对门店",
  "Checking your card…": "正在核验您的银行卡…",
  "Checking your cart…": "正在核对您的购物车…",
  "Checking your current cart…": "正在核对您当前的购物车…",
  "Checking your pickup code…": "正在核对您的取餐码…",
  "Checking your table connection…": "正在确认本桌连接…",
  Checkout: "结账",
  "Checkout details": "结账信息",
  "Checkout details saved.": "结账信息已保存。",
  "Checkout information expired. Get a current quote and reload details before saving.":
    "结账信息已过期。请重新获取报价并刷新信息后再保存。",
  "Checkout needs attention": "结账需要处理",
  "Checkout progress": "结账进度",
  "Choice group {value1}": "选项组 {value1}",
  "Choose between 1 and 100 of an item.": "每件商品请选 1 到 100 份。",
  "Choose {min} to {max}": "请选择 {min} 到 {max} 项",
  Clear: "清除",
  Close: "关闭",
  "Closed today": "今日不营业",
  "Closed today.": "今日不营业。",
  Code: "代码",
  "Confirm removal": "确认删除",
  "Confirm simulated payment": "确认模拟付款",
  "Confirmed refunds": "已确认的退款",
  "Confirming the latest public ordering options…": "正在确认最新的点单选项…",
  "Connect to the internet to load your order status.": "请连接网络以加载订单状态。",
  "Connection required": "需要网络连接",
  "Connection restored.": "网络已恢复。",
  "Contact method": "联系方式",
  "Contact support": "联系客服",
  "Contact the Store for support.": "请联系门店获取帮助。",
  "Contact the store": "联系门店",
  Contains: "含有",
  "Contains {value1}": "含有{value1}",
  "Continue shopping": "继续选购",
  "Continue to menu": "查看菜单",
  "Continue to payment": "去付款",
  "Continue to payment · {total}": "去付款 · {total}",
  "Corrected receipt": "更正后的收据",
  "No allergens listed. Ask staff if you have an allergy.": "未标注过敏原。如有过敏请询问店员。",
  "Round {round} sent to the kitchen": "第 {round} 轮已送到厨房",
  "Round {round} placed.": "第 {round} 轮已下单。",
  "Round {round} placed. Staff confirm it first.": "第 {round} 轮已下单，店员确认后开始做。",
  "Join {table}": "加入 {table}",
  "Not your table? Tell staff.": "不是您的桌？请告诉店员。",
  "No connection.": "没有网络。",
  "Your cart is kept on this phone. To order now, ask a staff member.":
    "购物车已保存在这部手机上，现在要点菜请找店员。",
  "Original receipt": "原始收据",
  "Voided receipt": "已作废的收据",
  "Updated receipt (after refund)": "更新后的收据（退款后）",
  "Couldn’t confirm your change. Try again.": "无法确认您的修改，请重试。",
  "Couldn’t update your cart. Review this item and try again.":
    "无法更新购物车。请检查这件商品后重试。",
  "Couldn’t update your cart. Try again.": "无法更新购物车，请重试。",
  "Couldn’t update your cart. Wait a moment, then try again.": "无法更新购物车。请稍等片刻后重试。",
  "Courier contact and precise location are never shown here.":
    "这里不会显示骑手的联系方式和精确位置。",
  "Cross-contact possible": "可能交叉接触",
  "DEMO payment": "演示付款",
  "Decrease quantity": "减少数量",
  "Decrease {item} quantity": "减少{item}的数量",
  "Remove {item}": "删除{item}",
  Delivery: "外送",
  "Delivery access denied": "无权查看外送",
  "Delivery confirmation": "外送确认",
  "Delivery link is invalid": "外送链接无效",
  "Delivery not found": "找不到外送",
  "Delivery options": "外送选项",
  "Delivery status unavailable": "外送状态暂不可用",
  "Delivery tracking is disabled": "外送跟踪已关闭",
  "Dietary tags are not provided by this menu. Availability is shown on each result; ask staff for dietary help.":
    "本菜单不提供饮食标签。每项结果都会显示能否供应；饮食方面的问题请询问店员。",
  "Digital receipt is disabled": "电子收据已关闭",
  "Dine in": "堂食",
  DineIn: "堂食",
  Directions: "导航",
  Discount: "折扣",
  "Discounts and fees": "折扣与费用",
  Dismiss: "关闭",
  "Do not put allergy or medical information in the preparation note; ask staff.":
    "请不要在制作备注中填写过敏或医疗信息，请直接告诉店员。",
  Done: "完成",
  "Edit cart": "修改购物车",
  Email: "邮箱",
  "Email my receipt": "把收据发到我的邮箱",
  "Enter a mobile number like 613 555 0123.": "请输入手机号码，例如 613 555 0123。",
  "Enter an email like name@example.com.": "请输入邮箱，例如 name@example.com。",
  "Enter a valid amount with up to two decimal places.": "请输入有效金额，最多两位小数。",
  "Enter an amount in dollars. Your tip is fixed when you continue to payment.":
    "请输入金额（加元）。点击去付款后小费即确定。",
  "Enter the six-digit code you were given.": "请输入您拿到的六位入桌码。",
  "Entered by staff": "由店员录入",
  "Estimated arrival is not available yet.": "暂时无法预计送达时间。",
  "Estimated arrival {earliestUtc} – {latestUtc}": "预计送达 {earliestUtc} – {latestUtc}",
  "Every order at this table was cancelled.": "这桌的所有点单都已取消。",
  "Every round at your table, from you and the other guests.": "您和同桌其他客人的每一轮点单。",
  "Everything at this table is served or closed.": "这桌的所有点单都已上齐或结束。",
  "Everything ordered at this table, by you and the other guests.":
    "您和同桌其他客人在这桌点的所有东西。",
  "Everything paid for has been served. The kitchen starts the next round once it’s paid.":
    "已付款的都已上齐。下一轮付款后厨房才会开始制作。",
  Featured: "推荐",
  Fees: "费用",
  "Fewer of this item are available than you chose.": "这件商品的可售数量少于您选择的数量。",
  "Finish or leave this sensitive flow before updating.": "请先完成或离开当前敏感操作再更新。",
  "Finish paying": "完成付款",
  "Finish paying for this round so the kitchen can start it.": "请为这一轮付款，厨房才能开始制作。",
  "For a pickup order: the store still has your order. Give your name or order number at the counter.":
    "自取订单：门店仍保留着您的订单，请在柜台报上姓名或订单号。",
  "For someone else after them, make a new code. A new code replaces this one.":
    "如还有其他人要加入，请生成新代码。新代码会替换这个。",
  "From {text}": "{text} 起",
  "Go to a safe menu route": "前往安全的菜单页面",
  "Go to the start": "回到首页",
  "Hide code": "隐藏代码",
  "Hours and address": "营业时间和地址",
  How: "方式",
  "How many": "数量",
  "I confirm the changed price": "我确认价格变动",
  "If nothing changes after a minute, give your order number to a staff member.":
    "如果一分钟后仍无变化，请把订单号告诉店员。",
  "If you already entered your card, the result shows here shortly. If you left before paying, finish paying below — you won’t be charged twice.":
    "如果您已经输入银行卡，付款结果很快会显示在这里。如果您还没付款就离开了，请在下面完成付款——不会重复扣款。",
  "In the queue": "排队中",
  "Increase quantity": "增加数量",
  "Increase {item} quantity": "增加{item}的数量",
  "Internal testing only. No real money is charged.": "仅供内部测试，不会产生真实扣款。",
  "Invite someone at your table": "邀请同桌的人",
  Issued: "签发时间",
  "It was a duplicate of another order.": "这是另一笔订单的重复订单。",
  "It will be cancelled at {time}. Ask a staff member if you need help.":
    "将于 {time} 取消。需要帮助请问店员。",
  "Item amounts on this version already include tax and any fees or discounts.":
    "本版本的商品金额已包含税费以及任何费用或折扣。",
  "Item not found": "找不到商品",
  "Item prices are before tax. Dishes refunded or never charged are not included. ":
    "菜品价格为税前价格，已退款或未收费的菜品不计入。",
  Items: "商品",
  "Items served": "已上的商品",
  "I’ve read and agree to the policies above": "我已阅读并同意以上条款",
  "Join code or invitation": "入桌码或邀请码",
  "Join table": "加入这桌",
  "Join this table": "加入这一桌",
  "Join your table first": "请先加入本桌",
  "Thank you for dining with us.": "谢谢光临",
  "Your meal at table {table} has ended.": "桌号 {table} 的用餐已结束。",
  "Nothing was ordered at table {table}, so nothing was charged.":
    "桌号 {table} 没有点单，所以没有扣款。",
  "From table {table}": "来自 {table} 桌",
  "Table {table} · rounds {rounds}": "{table} 桌 · 第 {rounds} 轮",
  "Order more": "再点一些",
  "Order at this table": "在这张桌点餐",
  "You pay on your phone each time you order. No account needed.":
    "每次点餐在手机上付款，不用注册。",
  "Start ordering": "开始点餐",
  "After you start, this receipt won’t open on this phone.":
    "开始新的点餐后，这部手机上就看不到刚才的收据了。",
  "After you answer, this receipt won’t open on this phone.":
    "回答之后，这部手机上就看不到刚才的收据了。",
  "This table is being cleaned. Pick another table or ask staff.":
    "这张桌正在清理，请换一张桌或找店员。",
  "Are you with the people already at this table?": "您和这桌的人是一起的吗？",
  "Yes, join them": "是，加入",
  "No, we just sat down": "不是，我们刚坐下",
  "People are using this table. If you’re together, join them, or ask staff.":
    "这张桌已经有人在用。如果是一起的就加入，或者找店员。",
  "This table can’t be started just now. Pick another table or ask staff.":
    "这张桌暂时不能开始。请换一张桌或找店员。",
  "First tell us if you’re with the people at this table.":
    "请先告诉我们，您是不是和这桌的人一起的。",
  "Back to the question": "回到这个问题",
  "Start this table first": "请先开始用这张桌",
  "Add a dish from the menu to start, or go back to start this table.":
    "从菜单加一道菜就可以开始，或者回到开始页开始用这张桌。",
  "Being remade · collect order {number} at the counter when it's ready":
    "正在重做 · 做好后请到柜台取 {number} 号",
  "We’re remaking an item for you. Collect order {number} at the counter when it’s ready.":
    "我们正在为您重做一道菜，做好后请到柜台取 {number} 号。",
  "People have just sat down at this table. If you’re with them, go back and join them. Your choices are kept here.":
    "这张桌刚有人坐下。如果是一起的，请回去加入他们。您选的内容还在这里。",
  "Back to this table": "回到这张桌",
  "This table can’t be started just now. Pick another table or ask staff. Your choices are kept here.":
    "这张桌暂时不能开始。请换一张桌或找店员。您选的内容还在这里。",
  "Nothing in your cart yet": "购物车还是空的",
  "Add a dish from the menu and this table starts for you.": "从菜单加一道菜，就会开始用这张桌。",
  "Add a dish from the menu to start.": "从菜单加一道菜就可以开始。",
  "Ready · collect order {number} at the counter": "做好了 · 请到柜台取 {number} 号",
  "This table at {storeDisplayName} isn’t open yet": "{storeDisplayName} 的这桌还没开台",
  "Table {table} at {storeDisplayName} isn’t open yet":
    "{storeDisplayName} 的桌号 {table} 还没开台",
  "Not sitting at table {table}? Tell staff, so they can give you the code for your table.":
    "您坐的不是桌号 {table}？请告诉店员，换成您这桌的二维码。",
  "Ask staff to seat you. This page goes on by itself a few seconds after staff open the table.":
    "请让店员带位。店员开台后几秒内，这里会自动继续。",
  "This QR code can’t be used": "这个二维码用不了",
  "Ask staff for help. Once staff have seated you, tap “We’ve been seated”.":
    "请找店员帮忙；店员带位后，请点“我们已入座”。",
  "This page is having trouble checking whether the table is open. Once staff have seated you, tap “We’ve been seated”.":
    "这里暂时查不到是否已开台。店员带位后，请点“我们已入座”。",
  "This page has stopped checking. Once staff have seated you, tap “We’ve been seated”.":
    "这里已停止自动查看。店员带位后，请点“我们已入座”。",
  "We’ve been seated": "我们已入座",
  "Continue ordering": "继续点单",
  "New party? Ask staff to seat you, then scan again.":
    "新的一桌？请让店员带位，开台后再扫一次码。",
  "You can order once staff seat you": "入座后才能点单",
  "You can order once staff seat you.": "入座后才能点单。",
  "You can order once staff seat you. Ask a staff member, then scan again.":
    "入座后才能点单。请让店员带位，然后再扫一次码。",
  Discounted: "已打折",
  "Rounding (tax worked out on the whole bill)": "取整（税额按整单计算）",
  "On the house": "店家赠送",
  "{comped} of {quantity} on the house": "{quantity} 份中的 {comped} 份店家赠送",
  "Part {number} paid by": "第 {number} 份付款方式",
  "We couldn’t load the receipt. Check your connection and try again.":
    "收据没能加载。请检查网络后重试。",
  "Keep a copy": "保留一份",
  "Keep browsing": "继续浏览",
  "Keep them": "保留",
  "Keep this page open while authoritative status is verified.":
    "正在核实最终状态，请保持本页打开。",
  "Kitchen status": "厨房状态",
  "Last checked": "最后检查",
  "Live updates are on.": "已开启实时更新。",
  "Loading cart": "正在加载购物车",
  "Loading checkout": "正在加载结账",
  "Loading checkout details…": "正在加载结账信息…",
  "Loading checkout…": "正在加载结账…",
  "Loading delivery status": "正在加载外送状态",
  "Loading order status": "正在加载订单状态",
  "Loading payment": "正在加载付款",
  "Loading receipt": "正在加载收据",
  "Loading secure card form…": "正在加载安全付款表单…",
  "Loading the current menu": "正在加载当前菜单",
  "Loading your cart…": "正在加载您的购物车…",
  "Loading your table": "正在加载本桌",
  "Make a code": "生成代码",
  "Make a new code": "生成新代码",
  "Make another code": "再生成一个代码",
  "Make it yours": "按您的口味来",
  "Making a code…": "正在生成代码…",
  "Matched term ·": "匹配词 ·",
  "May contain {value1}": "可能含有{value1}",
  Menu: "菜单",
  "Menu is being refreshed": "菜单正在刷新",
  "Menu is unavailable": "菜单暂不可用",
  "Menu navigation is unavailable. Scan the location QR code again.":
    "菜单导航暂不可用，请重新扫描门店二维码。",
  "Menu section": "菜单分区",
  "Menu sections": "菜单分区",
  "Merchant and order": "商家与订单",
  "Mobile number": "手机号",
  "Need help?": "需要帮助？",
  "Neither success nor failure is assumed.": "不会假定成功，也不会假定失败。",
  "Neither success nor failure is confirmed.": "尚未确认成功或失败。",
  "Next you’ll confirm a test payment. This is internal testing: no card is needed and no real money is charged.":
    "下一步您将确认一笔测试付款。这是内部测试：不需要银行卡，也不会产生真实扣款。",
  "No Order confirmation is assumed.": "不会假定订单已确认。",
  "No Payment request was sent and no Order was created.": "没有发出付款请求，也没有生成订单。",
  "Allergen info was just updated. Ask staff if unsure.": "过敏原信息刚刚更新，不确定请问店员。",
  "No allergen-free claim is made. Ask staff before ordering.":
    "不声称任何商品不含过敏原。点单前请先询问店员。",
  "The menu can’t open without a connection. It opens again by itself when you’re back online. Nothing was ordered.":
    "没有网络，暂时打不开菜单。网络恢复后会自动重新打开。没有下任何单。",
  "No contact details are required for your dine-in order.": "堂食订单不需要填写联系方式。",
  "No courier, location or proof details are available.": "暂无骑手、位置或送达凭证信息。",
  "No item or order was submitted. Try again or ask staff for help.":
    "没有提交任何商品或订单。请重试或向店员求助。",
  "No items available": "暂无可供应的商品",
  "No menu found": "找不到菜单",
  "No one at this table has ordered yet": "这桌还没有人点单",
  "No order was submitted. Try again or ask a staff member for help.":
    "没有提交任何订单。请重试或向店员求助。",
  "No order was submitted. You can ask a staff member for help.":
    "没有提交任何订单。您可以向店员求助。",
  "No pickup code is available for this order. Ask staff for help.":
    "这笔订单没有取餐码，请向店员求助。",
  "No receipt is available on this page yet.": "本页暂时还没有收据。",
  "No redirect or callback result is trusted.": "不会信任任何跳转或回调结果。",
  "No request or order was submitted. Reconnect, then try again.":
    "没有提交任何请求或订单。请恢复网络后重试。",
  "No tip": "不加小费",
  "Not charged": "未扣款",
  "Not chosen": "未选择",
  "Not collected": "未取餐",
  "Not enough left": "剩余不足",
  "Not found": "未找到",
  "Not paid": "未付款",
  "Not paid yet": "尚未付款",
  "Not started yet": "尚未开始",
  "Note:": "备注：",
  Nothing: "无",
  "Nothing was changed. Try loading it again.": "没有做任何更改，请重新加载。",
  "Offline is read-only. Nothing will replay when the connection returns.":
    "离线时只能查看，恢复网络后也不会自动提交任何操作。",
  "On hold until paid": "付款前暂缓",
  "One of the choices for this item is no longer available.": "这件商品的某个选项已不再供应。",
  "One of the chosen options is no longer available.": "所选的某个选项已不再供应。",
  "One of your choices has no current price. Ask staff for help.":
    "您的某个选项目前没有价格，请向店员求助。",
  "Online card": "银行卡在线付款",
  "Online ordering is paused for a short while. Try again in a few minutes, or order with a staff member.":
    "在线点单暂停一会儿。请几分钟后再试，或请店员帮您点单。",
  "Online ordering paused": "在线点单已暂停",
  "Online payment is unavailable": "在线付款暂不可用",
  "Only the person who joined this table first can make codes. A staff member can give you one.":
    "只有最先加入这桌的人可以生成代码，店员也可以给您一个。",
  "Only {available} {name} can be made right now — this line has {quantity}. {value1} before checkout.":
    "{name}目前只能做 {available} 份——这一行是 {quantity} 份。结账前请{value1}。",
  "Only {available} {name} can be made right now, so we couldn’t add more. Your cart is unchanged.":
    "{name}目前只能做 {available} 份，所以没有再加。您的购物车没有变化。",
  "Only {left} {name} can be made right now — you have {ordered} in your cart. {notCharged} {value1}, then try again.":
    "{name}目前只能做 {left} 份——您的购物车里有 {ordered} 份。{notCharged}请{value1}后重试。",
  "Open now": "营业中",
  // Batch 46 (v15 overnight 45): a day open 24 hours, and whole sentences around a Store's name.
  "Open 24 hours today": "今天 24 小时营业",
  "open 24 hours": "24 小时营业",
  "Open 24 hours today.": "今天 24 小时营业。",
  "You can order again {day} at {time}.": "{day} {time} 起可以再点单。",
  "{storeDisplayName} isn’t taking orders yet": "{storeDisplayName}暂时还不能下单",
  "{storeDisplayName} isn’t taking new orders right now": "{storeDisplayName}现在不接新订单",
  "Ask a staff member at {storeDisplayName}.": "请询问{storeDisplayName}的店员。",
  "How {storeDisplayName} handles your contact details:":
    "{storeDisplayName}如何处理您的联系方式：",
  "{label} registration no. {number}": "{label}登记号 {number}",
  "How many {name}": "{name}的数量",
  "Open the menu": "打开菜单",
  "Opening a new card payment…": "正在打开新的银行卡付款…",
  "Opening your order": "正在打开您的订单",
  "Opening your order on this phone…": "正在这部手机上打开您的订单…",
  "Opening your payment…": "正在打开您的付款…",
  "Operation reference": "操作编号",
  Optional: "可选",
  "Optional · up to {max}": "可选 · 最多 {max} 项",
  Order: "订单",
  "Order accepted": "订单已接单",
  "Order cancelled": "订单已取消",
  "Order cancelled by the store": "订单已被门店取消",
  "Order collected": "订单已取走",
  "Order complete": "订单已完成",
  "Order link is invalid": "订单链接无效",
  "Order more from the menu": "继续从菜单点单",
  "Order not accepted": "订单未被接受",
  "Order received": "已收到订单",
  "Order status": "订单状态",
  "Order status isn’t available": "订单状态暂不可用",
  "Order still processing": "订单仍在处理中",
  "Order submitted": "订单已提交",
  "Order summary": "订单摘要",
  "Order tracking is disabled": "订单跟踪已关闭",
  "Order type": "订单类型",
  "Order {orderNumber}": "订单 {orderNumber}",
  "Order {orderNumber} is in. Its progress will show here in a few seconds — this page updates by itself.":
    "订单 {orderNumber} 已收到。几秒后会在这里显示进度——本页会自动更新。",
  "Order {orderNumber}. Pickup code {value1}": "订单 {orderNumber}，取餐码 {value1}",
  "Ordered at": "下单时间",
  "Ordered at your table": "在您这桌点的",
  "Ordered by another guest": "由同桌其他客人点的",
  "Ordered by you": "您点的",
  "Ordering is paused": "点单已暂停",
  "Ordering is paused for a short while": "点单暂停一小会儿",
  "Closed now": "现在已打烊",
  "Orders on this phone": "这部手机上的订单",
  "Your order at {storeDisplayName} is kept on this phone. Scan {storeDisplayName}’s pickup QR code again to go back to it.":
    "您在{storeDisplayName}的订单仍保存在这部手机上，再扫{storeDisplayName}的自取二维码就能回去。",
  "Your order at {storeDisplayName} isn’t paid yet. Pay by {time}, or it is cancelled and you won’t be charged. Scan {storeDisplayName}’s pickup QR code again to pay for it.":
    "您在{storeDisplayName}的订单还未付款。请在 {time} 前付款，否则会取消，不会扣款。再扫{storeDisplayName}的自取二维码就能去付款。",
  "Order from the QR code you just scanned": "改在刚扫的二维码点单",
  "This table’s visit has ended": "这桌的用餐已结束",
  "Open your table to see its bill and receipt.": "打开“本桌”查看账单和收据。",
  "Your party’s table changed": "您这桌换桌了",
  "Open your table to see where your party is now.": "打开“本桌”查看您现在在哪一桌。",
  "This phone is no longer at this table": "这部手机已不在这桌",
  "To order with your table again, scan the QR code on the table.":
    "如需继续和同桌一起点单，请重新扫桌上的二维码。",
  "You can look at the menu. You can order once the store opens.":
    "可以先看看菜单，门店开门后就能点单。",
  "You can look at the menu. You can order once ordering starts again.":
    "可以先看看菜单，恢复点单后就能下单。",
  "Ordering is unavailable": "暂时无法点单",
  Other: "其他",
  "Page not found": "找不到页面",
  Paid: "已付款",
  "Paid amounts include tax and any tip. Amounts waiting for payment include tax, before any tip. Each guest pays for the rounds they order.":
    "已付金额包含税费和小费；待付金额包含税费，不含小费。每位客人为自己点的轮次付款。",
  "Paid on the store’s card machine": "已在门店刷卡机付款",
  "Paid online": "已在线付款",
  "Paid so far": "已付",
  "Paid. Checking on your order…": "已付款，正在查看您的订单…",
  "Paid. The staff will send it to the kitchen shortly.": "已付款，店员很快会把它送到厨房。",
  "Paid:": "已付：",
  "Part of your order is being remade. Please wait until it's ready before collecting it.":
    "您的订单有一部分正在重做，请等做好后再来取。",
  "Part of your order is being remade. Please wait until it's ready before showing this code.":
    "您的订单有一部分正在重做，请等做好后再出示这个代码。",
  "Part of your order sold out while we were getting it ready, so we didn’t place it and this order hasn’t been charged. Go back to your cart to change your order.":
    "准备过程中您订单里有商品售罄了，所以没有下单，这一单也没有扣款。请返回购物车修改订单。",
  "Partly refunded": "部分退款",
  "Partly served": "部分已上",
  "Pay by {value1}, or it is cancelled and nobody is charged.":
    "请在 {value1} 前付款，否则会取消，不会向任何人收费。",
  "Pay for round": "为这一轮付款",
  "Pay securely": "安全付款",
  "Pay with another card": "换一张卡付款",
  Payment: "付款",
  "Payment and Order facts come only from an approved server adapter.":
    "付款和订单信息只来自经批准的服务端接口。",
  "Payment and refund amounts can't be checked while you're offline.":
    "离线时无法核对付款和退款金额。",
  "Payment and refund amounts could not be checked just now. Refresh the receipt to try again.":
    "暂时无法核对付款和退款金额，请刷新收据重试。",
  "Payment and refunds": "付款与退款",
  "Payment attempt failed": "付款失败",
  "Payment boundary": "付款边界",
  "Payment confirmed": "付款成功",
  "Payment context is missing": "缺少付款信息",
  "Payment declined": "付款被拒",
  "Payment details come from your current checkout.": "付款信息来自您当前的结账。",
  "Payment failed": "付款失败",
  "Payment for this round didn’t go through. ": "这一轮付款没有成功。",
  "Payment for your order didn’t go through. ": "您的订单付款没有成功。",
  "Payment is not available": "暂时无法付款",
  "Payment not confirmed yet": "付款尚未确认",
  "Payment not finished": "付款未完成",
  "Payment pending": "付款处理中",
  "Payment received {amount}": "已收款 {amount}",
  "Payment received {amount} ({online} online, {machine} on the store’s card machine)":
    "已收款 {amount}（在线 {online}，门店刷卡机 {machine}）",
  "Payment received {amount} on the store’s card machine": "已在门店刷卡机收款 {amount}",
  "Payment requires a connection": "付款需要网络连接",
  "Payment result": "付款结果",
  "Payment result not found": "找不到付款结果",
  "Payment result unknown": "付款结果未知",
  "Payment update may be delayed": "付款更新可能延迟",
  "Payment wasn’t completed within 30 minutes, so this order was cancelled. If a payment still goes through, it will be refunded automatically.":
    "30 分钟内没有完成付款，订单已取消。如果之后付款仍然成功，会自动退款。",
  "Pending refunds": "处理中的退款",
  "Pending refunds are not confirmed refunds.": "处理中的退款不等于已确认的退款。",
  Phone: "电话",
  Pickup: "自取",
  "Pickup code": "取餐码",
  "Pickup codes are not used at this location. Ask staff at pickup.":
    "本店不使用取餐码，取餐时请询问店员。",
  "Pickup contact": "取餐联系人",
  "Pickup email": "取餐邮箱",
  "Pickup from {storeDisplayName} is selected.": "已选择在{storeDisplayName}自取。",
  "Pickup name": "取餐人姓名",
  "Plain preparation requests only. Do not enter allergy, medical or other sensitive details; ask staff for assistance.":
    "只写普通的制作要求。请不要填写过敏、医疗或其他敏感信息，如需帮助请问店员。",
  "Please check this item with staff before paying.": "付款前请先与店员确认这件商品。",
  "Please review your order before paying.": "付款前请再核对一下订单。",
  "Please wait": "请稍候",
  "Please wait before trying again": "请稍后再试",
  "Preparation note (optional)": "制作备注（可选）",
  "Preparation note must be 500 characters or fewer.": "制作备注不能超过 500 个字符。",
  Preparing: "准备中",
  "Preparing secure payment…": "正在准备安全付款…",
  "Preparing your order": "正在准备您的订单",
  "Preparing your payment…": "正在准备付款…",
  "Price changed. Confirm the new total before continuing.": "价格有变动，继续前请确认新的总价。",
  "Price confirmed at checkout": "结账时确认价格",
  "Price unavailable": "价格暂不可用",
  "Priced at checkout": "结账时计价",
  "Prices are being updated. Please try again in a moment.": "价格正在更新，请稍后再试。",
  "Your price is kept for {remaining}.": "价格为您保留{remaining}。",
  "Prices have expired. Checkout will price your order again.": "价格已过期，结账时会重新计价。",
  "Prices need a refresh": "价格需要刷新",
  "Print or save receipt": "打印或保存收据",
  "Privacy notice": "隐私声明",
  Promotion: "优惠",
  Quantity: "数量",
  "Quantity for {item}": "{item}的数量",
  "Quantity must be between 1 and 100.": "数量必须在 1 到 100 之间。",
  "Questions about this order?": "对这笔订单有疑问？",
  "Questions about this order? Call the store.": "对这笔订单有疑问？请致电门店。",
  "Questions about this order? Ask at the counter when you collect it.":
    "对这笔订单有疑问？请在取餐时到柜台询问。",
  Ready: "已做好",
  "Ready for pickup": "可以取餐",
  "Ready to order": "可以开始点单",
  "Ready — on its way to your table": "已做好 — 正送往您的桌上",
  "Reason:": "原因：",
  Receipt: "收据",
  "Receipt email": "收据邮箱",
  "Receipt history": "收据记录",
  "Receipt link is invalid": "收据链接无效",
  "Receipt not found": "找不到收据",
  "Receipts stay available on the phone that ordered for 24 hours after the visit started. Ask a staff member for a copy.":
    "从到店起 24 小时内，收据都可以在下单的手机上查看。需要副本请问店员。",
  "Received by the store": "门店已收到",
  "Reconnect and refresh to check again.": "恢复网络后刷新以再次检查。",
  "Reconnect to check your payment. Nothing will restart automatically.":
    "恢复网络后查看付款，不会自动重新开始。",
  "Reconnect to continue payment.": "恢复网络后继续付款。",
  "Reconnect to continue. Payment will not restart automatically.":
    "恢复网络后继续，付款不会自动重新开始。",
  "Reconnect to finish paying.": "恢复网络后完成付款。",
  "Your cart can’t open without a connection. It opens again by itself when you’re back online. Nothing was changed.":
    "没有网络，暂时打不开购物车。网络恢复后会自动重新打开。没有做任何更改。",
  "Reconnect to pay with another card.": "恢复网络后换一张卡付款。",
  "Reconnect to refresh.": "恢复网络后刷新。",
  "You’re offline. Your pickup code shows again when you’re back online.":
    "您现在离线。网络恢复后会自动显示取餐码。",
  Recorded: "已记录",
  "Refresh before changing delivery instructions.": "修改配送说明前请先刷新。",
  "Refresh cart": "刷新购物车",
  "Refresh code": "刷新代码",
  "Refresh now": "立即刷新",
  "Refresh prices": "刷新价格",
  "Refresh receipt": "刷新收据",
  "Refreshing…": "正在刷新…",
  "Water, cutlery, napkins": "水、餐具、纸巾",
  "Welcome to {storeDisplayName}": "欢迎光临 {storeDisplayName}",
  "Allergies? Ask a staff member before you order.": "有过敏？点单前请先问店员。",
  "Refund in progress": "退款处理中",
  "Refund on its way": "退款处理中",
  "Refund pending": "退款处理中",
  "Refund pending · {amount}": "退款处理中 · {amount}",
  "Refund pending — your payment is being returned in full.": "退款处理中 — 您的款项正在全额退回。",
  "Refund: {amount} returned to your original payment, including {tip} of the tip.":
    "退款：{amount} 已退回您原来的付款方式，其中含小费 {tip}。",
  "Refund: {amount} returned to your original payment.": "退款：{amount} 已退回您原来的付款方式。",
  Refunded: "已退款",
  "Refunded in full": "已全额退款",
  "Refunded in total": "退款合计",
  "Refunded {amount}": "已退款 {amount}",
  "Reissued receipt": "补发的收据",
  "Reload checkout details": "重新加载结账信息",
  "Remaking an item": "正在重做一件商品",
  "Remaking part of your order": "正在重做部分订单",
  Remove: "删除",
  "Remove every {name}": "删除所有{name}",
  "Remove my contact details": "删除我的联系方式",
  "Remove now": "立即删除",
  "Remove one {name}": "删除一份{name}",
  "Remove them now? The store won’t be able to call or email you about this order. You can still collect it by showing your order number.":
    "现在删除吗？删除后门店将无法就这笔订单给您打电话或发邮件。您仍可以出示订单号取餐。",
  "Remove {extra} of your {ordered} {name}": "从 {ordered} 份{name}中删除 {extra} 份",
  "Remove {name}": "删除{name}",
  "Removing…": "正在删除…",
  Required: "必选",
  "Required · choose {max}": "必选 · 选 {max} 项",
  "Results in {name}": "{name}中的结果",
  "Retrieving your receipt.": "正在获取您的收据。",
  "Retry checkout": "重试结账",
  "Retry pricing": "重新计价",
  "Retry saving details": "重新保存信息",
  "Retry the same operation": "重试同一操作",
  "Try this again": "再试一次",
  "You’re already at this table.": "您已在这一桌。",
  "We couldn’t confirm this change": "还没确认这次修改",
  "The network or the store’s system was busy. Trying again won’t change it twice.":
    "可能是网络或店里系统忙。再试一次不会重复修改。",
  "Return to checkout. This clean route does not accept callback claims from the URL.":
    "返回结账。此页面不接受网址中的回调结果。",
  "Return to entry": "返回入口",
  "Return to menu": "返回菜单",
  "Review cart": "查看购物车",
  "Review this item": "查看这件商品",
  "Round total": "本轮合计",
  "Round total including tax": "本轮合计（含税）",
  "Round {round}": "第 {round} 轮",
  Rounds: "各轮点单",
  "Rounds appear here as soon as someone at your table places an order.":
    "同桌有人下单后，各轮点单会显示在这里。",
  "Rounds that weren’t paid aren’t included.": "未付款的轮次不计入。",
  "Safe reason:": "原因：",
  "Saving checkout details…": "正在保存结账信息…",
  "Saving your details…": "正在保存您的信息…",
  "Scan again": "重新扫描",
  "Scan the location QR code": "扫描门店二维码",
  "Scan the location QR code again or ask a staff member for help.":
    "请重新扫描门店二维码，或向店员求助。",
  "Scan the location QR code again to continue your order.": "请重新扫描门店二维码以继续点单。",
  "Scan the location QR code to begin": "扫描门店二维码开始点单",
  Search: "搜索",
  "Search menu": "搜索菜单",
  "Search menu items": "搜索菜单商品",
  "Search results": "搜索结果",
  "Search the menu": "搜索菜单",
  "Search this menu": "搜索本菜单",
  Section: "分区",
  "Secure card payment": "安全的银行卡付款",
  "Secure payment": "安全付款",
  "See everything your table ordered": "查看这桌点的所有东西",
  "See your table": "查看本桌",
  "Selected option quantities must be positive whole numbers.": "所选选项的数量必须是正整数。",
  "Sent to the kitchen": "已送到厨房",
  Served: "已上",
  "Still waiting? Let a staff member know.": "还在等？请告诉店员。",
  "The payment didn’t go through and nothing was charged. Try again, use another card, or ask a staff member.":
    "付款没有成功，没有扣款。可以重试、换一张卡，或请店员帮忙。",
  Waiting: "等待中",
  "Served {value1} of {quantity}": "已上 {value1}/{quantity}",
  "Serving your order": "正在为您上菜",
  "Session expired": "会话已过期",
  "Scan the QR code again to keep ordering.": "请重新扫码继续点单。",
  "Your cart is kept and nothing was changed. Try loading it again.":
    "购物车已保留，没有做任何更改。请重新加载。",
  "Show or read this code to staff to collect your order. Valid until ":
    "向店员出示或读出这个代码即可取餐。有效期至 ",
  "Show pickup code": "显示取餐码",
  "Show this code to staff to collect your order. Valid until ":
    "向店员出示这个代码即可取餐。有效期至 ",
  "Show this code to the person joining you. It works once and for 15 minutes (until {time}).":
    "把这个代码给要加入的人看。只能用一次，15 分钟内有效（至 {time}）。",
  "Showing the last status loaded on this page.": "显示的是本页上次加载的状态。",
  "Showing the receipt already loaded on this page.": "显示的是本页已加载的收据。",
  "Showing what was loaded before. It may be out of date.":
    "显示的是之前加载的内容，可能不是最新的。",
  "Simulate a declined card (test only)": "模拟银行卡被拒（仅测试）",
  Size: "规格",
  "Sold out": "已售罄",
  "Sold out at this store right now. Please choose another item.":
    "本店目前已售罄，请选择其他商品。",
  "Some items are priced at checkout, with tax.": "部分商品在结账时计价（含税）。",
  "Some items have been served. Check the remaining items below.": "部分商品已上，剩余商品见下方。",
  "Some items in your cart can’t be made right now. {notCharged} Edit your cart, then try again.":
    "您购物车里有些商品现在做不了。{notCharged}请修改购物车后重试。",
  "Some items just ran out": "有些商品刚刚售罄",
  "Some payment attempts still need a final result.": "有些付款尝试仍在等待最终结果。",
  "Someone joined with this code. For someone else, make another code.":
    "已有人用这个代码加入。如还有其他人，请再生成一个代码。",
  "People at your table just scan the QR code on the table. If that is paused, make a code here for them to enter.":
    "同桌的人扫桌上的二维码就能加入。如果扫码被暂停，可以在这里生成邀请码给他们。",
  "Something in your cart can’t be ordered as selected. Review your cart, then refresh.":
    "您购物车里有东西不能按所选方式下单。请检查购物车后刷新。",
  Sponsored: "赞助",
  "Staff entered this round for your table. Pay them on the card machine and the kitchen starts it.":
    "这一轮由店员为您这桌录入。请在刷卡机上付款，厨房随后开始制作。",
  "Start a new order": "开始新订单",
  "Start an empty cart": "开一个空购物车",
  "Start secure payment": "开始安全付款",
  "Start your order": "开始点单",
  "This order stays on this phone. Scan this store’s pickup code again to come back to it.":
    "这笔订单仍在这部手机上。再次扫描本店的自取二维码即可回到这笔订单。",
  "Starting a new order here closes this order on this phone. The store still has it. To keep the receipt, open the order first.":
    "在这里开始新订单会在这部手机上结束当前订单，门店仍保留着它。如需保留收据，请先打开这笔订单。",
  "Your earlier cart here has ended, so this is a new cart. The store still has the orders you placed; ask the store if you need a receipt.":
    "您之前在这里的购物车已结束，这是一个新的购物车。门店仍保留着您下过的订单；需要收据请问门店。",
  "Your earlier cart here has ended, so this is a new cart.":
    "您之前在这里的购物车已结束，这是一个新的购物车。",
  "The store isn’t taking new orders right now. Your cart and orders are still here.":
    "门店现在不接新订单。您的购物车和订单仍在这里。",
  "Starting your cart…": "正在创建购物车…",
  Status: "状态",
  "Status may be delayed": "状态可能延迟",
  "Status not confirmed": "状态未确认",
  "Still at your table and want to order more? Scan the table QR code again. If it asks for a join code, a staff member can give it to you.":
    "还在座位上想再点？请重新扫描桌上的二维码。如果需要入桌码，店员可以给您。",
  "Store handoff": "门店交接",
  "Store hours and address": "营业时间和地址",
  "Submitting payment…": "正在提交付款…",
  Subtotal: "小计",
  "Subtotal before tax": "税前小计",
  "Table joining is unavailable here. Ask staff for help. You can still browse the menu.":
    "这里暂时无法加入桌位，请向店员求助。您仍然可以浏览菜单。",
  "Table total": "本桌合计",
  Tax: "税",
  "Tax can’t be calculated right now. Ask staff for help.": "暂时无法计算税费，请向店员求助。",
  "Tax is added at checkout.": "结账时加税。",
  "Tell a staff member before you eat. They can check any dish for you.":
    "用餐前请告诉店员，他们可以帮您确认任何菜品。",
  "Test tax (internal testing only)": "测试税率（仅限内部测试）",
  "Thank you. Your order has been sent to the kitchen.": "谢谢，您的订单已送到厨房。",
  "Thank you. Your payment went through.": "谢谢，付款成功。",
  "That join code doesn’t work for this table now. Ask staff, or the person who joined your table first, for the table’s current join code.":
    "这个入桌码现在不能加入这一桌。请向店员或同桌先加入的人要这桌现在的入桌码。",
  "The Provider IDR and public Guest Payment adapter are not available.":
    "第三方付款接口暂不可用。",
  "The connection dropped before we could confirm. Retry to check.":
    "在确认前网络中断了，请重试以查看结果。",
  "The current published menu has no matching items.": "当前发布的菜单中没有匹配的商品。",
  "The details below may be out of date. Refresh to check for an update.":
    "以下信息可能不是最新的，请刷新查看。",
  "The kitchen has your order and will start preparing it soon.":
    "厨房已收到您的订单，很快开始制作。",
  "The kitchen is preparing your order.": "厨房正在制作您的订单。",
  "The kitchen starts this round once it is paid.": "这一轮付款后厨房才会开始制作。",
  "The kitchen starts your order once it’s paid.": "付款后厨房才会开始制作。",
  "The latest cart was loaded. Review your change before submitting again.":
    "已加载最新的购物车，再次提交前请核对您的修改。",
  "The link has expired or was already used. Each link works once, for 30 minutes.":
    "链接已过期或已被使用。每个链接只能用一次，30 分钟内有效。",
  "The payment is being refunded to the card that paid.": "款项正在退回付款的银行卡。",
  "This round was paid and has not been refunded. Ask a staff member.":
    "这一轮已付款，还没有退款。请问店员。",
  "The payment result is still being confirmed.": "付款结果仍在确认中。",
  "The payment was refunded.": "款项已退回。",
  "The person who started the table can start an empty cart to continue ordering. Previous items won’t be copied.":
    "开这桌的人可以开一个空购物车继续点单，之前的商品不会被复制。",
  "The price of this item changed since you added it.": "这件商品加入后价格有变动。",
  "The server will determine the exact amount and allowed method.":
    "具体金额和付款方式由服务端确定。",
  "The store": "门店",
  "The store cancelled it at your request.": "门店已按您的要求取消。",
  "The store has closed": "门店已打烊",
  "The store closed for the day before this pickup was collected. Contact the store about your order or a refund.":
    "门店今天已打烊，这份自取单没有被取走。请联系门店处理订单或退款。",
  "The store closed this pickup after the pickup time ended. Contact the store about your order or a refund.":
    "取餐时间结束后，门店关闭了这笔自取订单。关于订单或退款，请联系门店。",
  "The store couldn’t accept your order, so your payment is being refunded to your original payment method.":
    "门店无法接受您的订单，您的款项正在退回原来的付款方式。",
  "The store couldn’t accept your order, so your payment was refunded to your original payment method.":
    "门店无法接受您的订单，您的款项已退回原来的付款方式。",
  "The store couldn’t prepare it.": "门店无法制作。",
  "The store has your order and will start preparing it soon.":
    "门店已收到您的订单，很快开始制作。",
  "The store hasn’t confirmed your order yet. Please wait or contact the store.":
    "门店还没有确认您的订单，请稍候或联系门店。",
  "The store is closed now.": "门店现在已打烊。",
  "The store isn’t taking orders right now, so you haven’t been charged. Try again when the store reopens, or ask staff.":
    "门店现在不接单，所以您没有被扣款。请在门店重新营业后再试，或询问店员。",
  "The store still has your order. Give your name or order number to a staff member.":
    "门店仍保留着您的订单，请把姓名或订单号告诉店员。",
  "The store stopped taking orders before payment started, so you haven’t been charged. Check the store’s hours or ask staff.":
    "门店在付款开始前停止接单，所以您没有被扣款。请查看门店营业时间或询问店员。",
  "The store uses this only to contact you about this order, for example if an item sold out. It’s deleted 30 days after your order, and you can remove it sooner from your order page.":
    "门店只会用它就这笔订单联系您，例如商品售罄时。它会在下单 30 天后删除，您也可以在订单页提前删除。",
  "The time to pay for this has ended, so you haven’t been charged. Ask staff if you still want it.":
    "这一份的付款时间已过，您没有被扣款。如果仍然需要，请询问店员。",
  "The time to pay for this order has ended, so you haven’t been charged. Ask staff for help.":
    "这笔订单的付款时间已过，您没有被扣款。请向店员求助。",
  "There are no matching published items right now.": "目前没有匹配的已发布商品。",
  "There were no contact details on this order.": "这笔订单没有联系方式。",
  "There were too many tries with this link. Please wait an hour or ask the store.":
    "这个链接尝试次数太多，请一小时后再试或询问门店。",
  "There’s no receipt for this order on this phone. A receipt shows on the phone that placed the order once it’s paid. Ask a staff member if you need a copy.":
    "这部手机上没有这笔订单的收据。订单付款后，收据会显示在下单的手机上。需要副本请问店员。",
  "These prices have expired. Checkout will price your order again.":
    "这些价格已过期，结账时会重新计价。",
  "This cart can’t accept more items. Ask staff for help continuing your order.":
    "这个购物车不能再加商品，请向店员求助以继续点单。",
  "This cart can’t accept more items. Your previously paid orders remain unchanged.":
    "这个购物车不能再加商品。您之前已付款的订单不受影响。",
  "This cart can’t be checked out right now.": "这个购物车现在无法结账。",
  "This cart is closed and cannot accept another item.": "这个购物车已关闭，不能再加商品。",
  "This cart isn’t available in your current session.": "当前会话无法使用这个购物车。",
  "This cart isn’t available. See the message on this page.": "这个购物车不可用，请查看本页提示。",
  "This cart timed out. Return to the menu and add an item; your table continues with a new cart.":
    "这个购物车已超时。请返回菜单加入商品，您这桌会用新的购物车继续。",
  "This cart was abandoned and can’t be changed.": "这个购物车已被放弃，不能修改。",
  "This checkout has ended": "这次结账已结束",
  "This choice can’t be ordered as selected.": "这个选项不能按所选方式下单。",
  "This code has expired. Make a new one if someone still needs to join.":
    "这个代码已过期。如果还有人要加入，请生成新的。",
  "This code no longer works. A staff member can give a code to someone joining.":
    "这个代码已失效，店员可以给要加入的人一个代码。",
  "This join code was already used. Ask staff, or the person who invited you, for a new one.":
    "这个入桌码已经用过了。请向店员或邀请您的人要一个新的。",
  "This code was replaced. Make a new one.": "这个代码已被替换，请生成新的。",
  "This entry link can’t be used": "这个入口链接无法使用",
  "This item can’t be ordered as selected. Review your choices.":
    "这件商品不能按所选方式下单，请检查您的选择。",
  "This item is no longer available.": "这件商品已不再供应。",
  "This item is no longer on the menu.": "这件商品已不在菜单上。",
  "This item is not in the current published menu.": "这件商品不在当前发布的菜单中。",
  "This item is sold out right now.": "这件商品现在已售罄。",
  "This link can’t open your order": "这个链接无法打开您的订单",
  "This link doesn’t lead anywhere. Scan the location QR code again or open the menu.":
    "这个链接没有对应的页面。请重新扫描门店二维码或打开菜单。",
  "This location is not accepting orders. Ask staff about current hours or alternatives.":
    "本店目前不接单，请向店员询问营业时间或其他方式。",
  "This menu can’t be opened": "无法打开这个菜单",
  "This order can’t be paid yet. Ask staff for help.": "这笔订单暂时无法付款，请向店员求助。",
  "This order has reached the limit of card tries. Ask staff to pay at the counter.":
    "这笔订单的银行卡付款尝试次数已达上限，请到柜台请店员收款。",
  "This order is complete.": "这笔订单已完成。",
  "This order isn’t available on this phone": "这部手机上无法查看这笔订单",
  "This order was cancelled because its payment didn’t go through. You weren’t charged for it.":
    "这笔订单因付款未成功已取消，您没有被扣款。",
  "This order was stopped before anyone paid, and its dishes went back to your table’s cart. Nobody was charged for it.":
    "这笔订单在付款前已停止，菜品已放回本桌购物车，没有向任何人收费。",
  "This order was cancelled by the store. Nobody was charged for it.":
    "这笔订单已被门店取消，没有向任何人收费。",
  "This page checks for updates every few seconds.": "本页每隔几秒自动检查更新。",
  "This page needs the QR code at the table or pickup location. No store search is shown.":
    "本页需要扫描餐桌或取餐处的二维码，不提供门店搜索。",
  "This payment cannot be identified in this window. Contact the store to check your payment before paying again.":
    "无法在这个窗口识别这笔付款。再次付款前请联系门店核对。",
  "This payment can’t be shown on this phone right now. Contact the store to check its status.":
    "这笔付款现在无法在这部手机上显示，请联系门店查询状态。",
  "This payment update may be out of date. Refresh to check again.":
    "付款信息可能不是最新的，请刷新再查看。",
  "This payment wasn’t finished in time, so it was cancelled. Nothing was charged.":
    "这笔付款没有及时完成，已取消，没有扣款。",
  "This pickup code expired. Ask staff at the counter; they can check your order number.":
    "这个取餐码已过期。请到柜台询问店员，他们可以核对您的订单号。",
  "This receipt is no longer available on this phone": "这部手机上已无法查看这张收据",
  "This round never went to the kitchen. No one was charged for it.":
    "这一轮没有送到厨房，没有向任何人收费。",
  "This round was cancelled because its payment didn’t go through. You weren’t charged for it.":
    "这一轮因付款未成功已取消，您没有被扣款。",
  "This round was cancelled by the store. ": "这一轮已被门店取消。",
  "This round wasn’t sent to the kitchen. Ask staff if you still want it.":
    "这一轮没有送到厨房。如果仍需要，请询问店员。",
  "This round was stopped before anyone paid, and its dishes went back to your table’s cart. Nobody was charged for it.":
    "这一轮在付款前已停止，菜品已放回本桌购物车，没有向任何人收费。",
  "This round was cancelled by the store. Nobody was charged for it.":
    "这一轮已被门店取消，没有向任何人收费。",
  "This round will be cancelled at {value1}. ": "这一轮将于 {value1} 取消。",
  "This route is safe for an explicit update.": "这个页面可以安全地进行更新。",
  "This session isn’t part of the table any more, or only the person who started the table can restart this cart. Scan the table QR code again or ask staff for help.":
    "这个会话已不属于这一桌，或只有开这桌的人可以重开购物车。请重新扫描桌上的二维码或向店员求助。",
  "This size is sold out": "这个规格已售罄",
  "{name} isn't available right now.": "{name}现在不供应。",
  "Not available now": "现在不供应",
  "One of your choices isn’t available right now. Please choose another.":
    "您选的一项现在不供应，请另选。",
  "This item isn’t available right now.": "这道菜现在不供应。",
  "{option} isn't available right now. Please choose another.": "{option}现在不供应，请另选。",
  "This size is sold out right now. Please choose another size.":
    "这个规格目前已售罄，请选择其他规格。",
  "This table QR code is no longer in use": "这个桌台二维码已停用",
  "This table QR code is no longer in use. Please ask a staff member.":
    "这个桌台二维码已停用，请询问店员。",
  "This table QR code was replaced": "这个桌台二维码已被替换",
  "This table QR code was replaced. Please ask a staff member.":
    "这个桌台二维码已被替换，请询问店员。",
  Tip: "小费",
  "Tip ({symbol})": "小费（{symbol}）",
  "Tip amount": "小费金额",
  "To start a new order, scan the QR code at your table or at the counter.":
    "如要开始新订单，请扫描桌上或柜台的二维码。",
  Tonight: "今晚",
  Today: "今天",
  "Today’s hours: ": "今日营业时间：",
  "Too many tries. Wait a few minutes before trying again, or ask staff for help.":
    "尝试次数太多。请等几分钟再试，或向店员求助。",
  Total: "合计",
  "Total after refunds": "退款后合计",
  "Total including tax": "含税合计",
  "Total including tax and tip": "含税和小费合计",
  "Total ordered": "点单合计",
  "Total to pay": "应付合计",
  "Track your delivery": "跟踪外送",
  "Track your order": "跟踪订单",
  "Training data only.": "仅为训练数据。",
  "Try again": "重试",
  "Try again in ": "请在 ",
  "Try again later or ask a staff member for help.": "请稍后再试，或向店员求助。",
  "Try again{value1}.": "请{value1}后重试。",
  "Try another card": "换一张卡",
  "Try loading status": "重新加载状态",
  "Two discounts can’t be combined on this order.": "这笔订单不能同时使用两个折扣。",
  "Two of the chosen options can’t be combined.": "所选的两个选项不能同时选择。",
  "Type an item name to find it on today’s menu.": "输入商品名，在今天的菜单中查找。",
  "Update approved instruction before cutoff": "在截止前更新已确认的配送说明",
  "Update now": "立即更新",
  Updates: "更新",
  "Updating your cart…": "正在更新购物车…",
  "Use the exact link provided after checkout.": "请使用结账后提供的原始链接。",
  "Use the exact link supplied for this order.": "请使用为这笔订单提供的原始链接。",
  "Verify the same payment operation": "核实同一笔付款操作",
  "Verify your payment": "核实您的付款",
  "Verifying payment": "正在核实付款",
  "Verifying payment…": "正在核实付款…",
  Version: "版本",
  "View cart": "查看购物车",
  "View order": "查看订单",
  "View order status": "查看订单状态",
  "View receipt and support": "查看收据和帮助",
  "View your receipt": "查看您的收据",
  "View {name}": "查看{name}",
  "Waiting for payment": "等待付款",
  "Nothing is charged now. Your table pays once at the end.": "现在不收款。这桌最后一起结账。",
  Send: "送出",
  "This table pays for each round as it orders. Continue to payment instead.":
    "这桌每一轮点完就付款。请继续付款。",
  "On the table's bill": "记入本桌账单",
  "To pay at the end": "最后结账",
  "Rounds go to the kitchen when they are sent. The table pays once at the end, with tax.":
    "每一轮提交后直接送厨房。这桌最后一起结账，含税。",
  "Waiting for the store": "等待门店",
  "We can make only {left} {name} along with the rest of your order — some items use the same ingredients. {notCharged} {value1} or change other items, then try again.":
    "结合您订单里的其他商品，{name}只能做 {left} 份——有些商品用到相同的配料。{notCharged}请{value1}或修改其他商品后重试。",
  "We can’t make that many right now. Choose fewer.": "现在做不了那么多，请减少数量。",
  "We couldn’t add this right now. Please try again.": "暂时无法加入，请重试。",
  "We couldn’t confirm checkout. Retry to recover the same checkout.":
    "无法确认结账，请重试以恢复同一次结账。",
  "We couldn’t confirm your details were saved. Retry saving before changing them.":
    "无法确认您的信息已保存，修改前请重新保存。",
  "We couldn’t confirm your prices. Retry to continue without creating a second order.":
    "无法确认价格。请重试，不会生成第二笔订单。",
  "We couldn’t continue this checkout. Review your cart and scan the QR code again if needed.":
    "无法继续这次结账。请检查购物车，必要时重新扫描二维码。",
  "We couldn’t load your cart": "无法加载您的购物车",
  "The store’s system is busy": "店里的系统有点忙",
  "Nothing has been ordered. This page asks again by itself in a few seconds.":
    "还没有下单。几秒后本页会自动再试。",
  "Your cart is kept. It loads again by itself in {seconds} seconds.":
    "购物车还在，{seconds} 秒后会自动重新加载。",
  "Nothing was changed. Try again in {seconds} seconds.": "这次没有改动，请 {seconds} 秒后再试。",
  "Your order and cart are kept. This page loads again by itself in {seconds} seconds.":
    "您的订单和购物车都还在，页面会在 {seconds} 秒后自动重新加载。",
  "Trying again…": "正在重试…",
  "We couldn’t load your checkout details. Refresh your checkout to try again.":
    "无法加载结账信息，请刷新结账后重试。",
  "We couldn’t load your order status. Please try again.": "无法加载订单状态，请重试。",
  "We couldn’t load your payment": "无法加载您的付款",
  "We couldn’t load your receipt": "无法加载您的收据",
  "We couldn’t load your table": "无法加载本桌",
  "We couldn’t make a code. Try again, or ask a staff member for one.":
    "无法生成代码。请重试，或向店员要一个。",
  "We couldn’t open another card payment. Check your connection and try again.":
    "无法打开新的银行卡付款，请检查网络后重试。",
  "We couldn’t open your payment. Check your connection and try again.":
    "无法打开您的付款，请检查网络后重试。",
  "We couldn’t prepare your card payment. Check the form and try again.":
    "无法准备银行卡付款，请检查表单后重试。",
  "We couldn’t price your order just now. Try again in a moment; if it still doesn’t work, ask staff to take your order.":
    "暂时无法为您的订单计价。请稍后再试；如果仍然不行，请店员帮您点单。",
  "We couldn’t reach the store": "无法连接门店",
  "We couldn’t show that code. Make a new one.": "无法显示这个代码，请生成新的。",
  "We couldn’t update your order status. The details below may be out of date.":
    "无法更新订单状态，以下信息可能不是最新的。",
  "We don’t have enough left to make {name} along with the rest of your order — some items use the same ingredients. {notCharged} {value1} or change other items, then try again.":
    "结合您订单里的其他商品，现在剩下的不够做{name}——有些商品用到相同的配料。{notCharged}请{value1}或修改其他商品后重试。",
  "We don’t know which location you’re ordering from. Scan the QR code again to open the menu.":
    "不确定您在哪家门店点单，请重新扫描二维码打开菜单。",
  "We have your order. The store will confirm it shortly.": "已收到您的订单，门店很快会确认。",
  "We send your receipt to this address once. It’s deleted 30 days after your order, and you can remove it sooner from your order page.":
    "我们只会把收据发到这个邮箱一次。它会在下单 30 天后删除，您也可以在订单页提前删除。",
  "We won’t show an out-of-date menu. Try again shortly.": "不会显示过期的菜单，请稍后再试。",
  "We’ll also email you when the store has your order and when it’s ready.":
    "门店收到订单和订单做好时，我们也会发邮件通知您。",
  "We’ll also text you when the store has your order and when it’s ready.":
    "门店收到订单和订单做好时，我们也会发短信通知您。",
  "We’re remaking an item for you. It will be brought to your table shortly.":
    "我们正在为您重做一件商品，很快会送到您的桌上。",
  "We’re remaking part of your order. We’ll have it ready shortly — please wait before collecting it.":
    "我们正在重做您订单的一部分，很快就好——请稍等再来取。",
  "We’re updating your order status. Check again shortly.": "正在更新您的订单状态，请稍后再查看。",
  "What was refunded": "退款内容",
  "With your choices:": "按您的选择：",
  "You can follow your table’s order, and what has been served, on your table’s page.":
    "您可以在桌位页查看这桌的点单和已上的菜品。",
  "You can still view and save this receipt on this phone until":
    "您仍可以在这部手机上查看和保存这张收据，直到",
  "You can still view and save your receipt on this phone for 24 hours after your visit started.":
    "从到店起 24 小时内，您仍可以在这部手机上查看和保存收据。",
  "You can try again now.": "现在可以重试了。",
  "You haven’t been charged for it. Go back to your cart to check out again, or ask a staff member for help.":
    "这一份没有向您收费。请返回购物车重新结账，或向店员求助。",
  "You haven’t been charged.": "您没有被扣款。",
  "This order hasn’t been charged. Check your connection and try again.":
    "这一单没有扣款。请检查网络后重试。",
  "You ordered at a table from this phone. You can check your order and everything your table ordered.":
    "您在这部手机上为餐桌点过单，可以查看您的订单和这桌点的所有东西。",
  "You placed a pickup order from this phone. Check its status and your pickup code.":
    "您在这部手机上下过自取订单，可以查看订单状态和取餐码。",
  "Your Store session expired. Scan the location QR code again.":
    "您的门店会话已过期，请重新扫描门店二维码。",
  "Your card was declined. Nothing was charged.": "您的银行卡被拒，没有扣款。",
  "Your card was declined. Try another card or ask staff to pay at the counter.":
    "您的银行卡被拒。请换一张卡，或到柜台请店员收款。",
  "Your card was declined. Try another card or ask staff to take payment at your table.":
    "您的银行卡被拒。请换一张卡，或让店员在桌边收款。",
  "Your cart": "您的购物车",
  "Your cart can’t be changed from this session. See the message on this page.":
    "这个会话无法修改您的购物车，请查看本页提示。",
  "Your cart changed. Refresh to price the current cart.":
    "您的购物车有变动，请刷新以按当前购物车计价。",
  "Your cart changed. Review it before trying again.": "您的购物车有变动，请检查后再试。",
  "Your cart changed. Review the current cart before trying again.":
    "您的购物车有变动，请先查看当前购物车再试。",
  "Your cart expired. See the message on this page.": "您的购物车已过期，请查看本页提示。",
  "Your cart is closed. See the message on this page.": "您的购物车已关闭，请查看本页提示。",
  "Your cart is empty": "购物车是空的",
  "Your cart is empty.": "购物车是空的。",
  "Your cart is empty. Choose an item to start.": "购物车是空的，选一件商品开始吧。",
  "Your cart is up to date.": "购物车已是最新。",
  "Your cart may be out of date. Refresh before making a change.":
    "您的购物车可能不是最新的，修改前请先刷新。",
  "Your checkout changed. Reload details before trying again.":
    "结账信息有变动，请重新加载后再试。",
  "Your contact details": "您的联系方式",
  "Your contact details couldn’t be removed right now. Check your connection and try again.":
    "暂时无法删除您的联系方式，请检查网络后重试。",
  "Your contact details had already been removed from this order. There is nothing more to remove.":
    "这笔订单的联系方式已经删除过了，没有需要再删除的内容。",
  "Your contact details have been removed from this order.": "您的联系方式已从这笔订单中删除。",
  "Your current session can’t access this menu. Scan the location QR code again or ask staff for help.":
    "当前会话无法访问这个菜单，请重新扫描门店二维码或向店员求助。",
  "Your details": "您的信息",
  "Your food is ready and will be brought to your table shortly.":
    "您的餐点已做好，很快会送到您的桌上。",
  "Your items": "您的商品",
  "Your last card is still being checked. Check the payment status again.":
    "您上一张卡仍在核验中，请再次查看付款状态。",
  "Your note is too long.": "备注太长了。",
  "Your order": "您的订单",
  "Your order has been cancelled.": "您的订单已取消。",
  "Your order has been collected.": "您的订单已取走。",
  "Your order has been collected. Enjoy!": "您的订单已取走，请慢用！",
  "Your order is complete. Thank you for visiting!": "订单已完成，感谢光临！",
  "Your order is ready": "您的订单已做好",
  "Your order is ready at the counter.": "您的订单已在柜台做好。",
  "Your order is ready. Collect it at the counter.": "您的订单已做好，请到柜台取餐。",
  "Your order is ready. Show your order number at the counter — staff will check your name or phone number.":
    "您的订单已做好。请在柜台出示订单号——店员会核对您的姓名或手机号。",
  "Your order is ready. Your pickup code appears here in a moment.":
    "您的订单已做好，取餐码马上会显示在这里。",
  "Your order is ready. Your pickup code appears here in a moment. If you’re already at the counter, show your order number — staff will check your name or phone number.":
    "您的订单已做好，取餐码马上会显示在这里。如果您已经在柜台，请出示订单号——店员会核对您的姓名或手机号。",
  "Your order is still processing.": "您的订单仍在处理中。",
  "Your order isn’t ready yet. The code appears here when it is.":
    "您的订单还没做好，做好后代码会显示在这里。",
  "Your order number": "您的订单号",
  "Your order wasn’t accepted.": "您的订单未被接受。",
  "Your payment is still being confirmed. Don’t start another payment.":
    "您的付款仍在确认中，请不要再次付款。",
  "Your payment was refunded in full.": "您的款项已全额退回。",
  "Your pickup code appears here as soon as your order is ready.":
    "订单做好后，取餐码会立即显示在这里。",
  "Your pickup code appears here once your order is ready.": "订单做好后，取餐码会显示在这里。",
  "Your pickup code can’t be shown right now. Try again or ask staff.":
    "现在无法显示您的取餐码，请重试或询问店员。",
  "Your pickup code changed. Check again.": "您的取餐码已更换，请再查看一次。",
  "Your previous prices expired. Refresh to price your order again.":
    "之前的价格已过期，请刷新重新计价。",
  "Your receipt appears on your order page, where you can print or save it.":
    "收据会显示在您的订单页，您可以在那里打印或保存。",
  "Your session ended. Scan the location QR code again to continue.":
    "您的会话已结束，请重新扫描门店二维码继续。",
  "Your table": "本桌",
  "Your table at {storeDisplayName} is confirmed for dine-in.":
    "您在 {storeDisplayName} 的堂食桌位已确认。",
  "Your table connection is confirmed. You can continue to the menu. No order has been placed.":
    "已确认本桌，可以继续查看菜单。尚未下单。",
  "Your table was changed. Ask a staff member for a join code for your new table.":
    "您已换桌，请向店员索取新桌的入桌码。",
  "Your table · {tableLabel}": "本桌 · {tableLabel}",
  "Your table's earlier cart timed out, so items that hadn't been ordered were cleared. Orders already placed are not affected.":
    "您这桌之前的购物车已超时，尚未下单的商品已清除。已下的订单不受影响。",
  "Your table’s cart timed out and a new one couldn’t be started just now. Wait a moment, then add the item again.":
    "您这桌的购物车已超时，暂时无法开新的购物车。请稍等后重新加入商品。",
  "Your table’s last order is still being processed.": "您这桌上一笔订单仍在处理中。",
  "Your total, including tax, is calculated at checkout.": "含税总价在结账时计算。",
  "Your visit has ended": "您的用餐已结束",
  "Your visit on this phone has ended": "您在这部手机上的用餐已结束",
  "Your visit on this phone has ended, so the code can’t be shown here. Give your name or order number at the counter.":
    "您在这部手机上的用餐已结束，所以这里无法显示代码。请在柜台报上姓名或订单号。",
  "Your visit on this phone has ended, so this can’t be changed here. Ask the store to remove your contact details; they are also deleted automatically 30 days after the order.":
    "这部手机上的到店已结束，这里不能再修改。可以请门店删除您的联系方式；订单 30 天后也会自动删除。",
  "You’ll enter your card on the next step. Nothing is charged until you confirm.":
    "下一步输入银行卡，确认前不会扣款。",
  "You’re offline": "您已离线",
  "You’re offline, so no code was made. Reconnect, then try again.":
    "您已离线，没有生成代码。请恢复网络后重试。",
  "You’re offline.": "您已离线。",
  "You’re offline. Joining and recovery are paused. Reconnect, then try again.":
    "您已离线。加入和恢复已暂停，请恢复网络后重试。",
  "You’re offline. Nothing was queued or replayed.": "您已离线，没有提交任何操作。",
  "You’re offline. Reconnect to continue; nothing will be submitted automatically.":
    "您已离线。恢复网络后继续，不会自动提交任何内容。",
  "You’re offline. Your cart can’t be changed until you reconnect.":
    "您已离线，恢复网络前无法修改购物车。",
  "You’ve joined this table": "您已加入这一桌",
  "You’ve made a lot of codes in the last few minutes. Try again in a few minutes, or ask a staff member for one.":
    "您在几分钟内生成了很多代码。请几分钟后再试，或向店员要一个。",
  "You’ve made a lot of codes in the last few minutes. You can make another at {value1}, or ask a staff member for one.":
    "您在几分钟内生成了很多代码。您可以在 {value1} 再生成一个，或向店员要一个。",
  "about {hours} hours": "约 {hours} 小时",
  "about {minutes} minutes": "约 {minutes} 分钟",
  "contains {value1}": "含有{value1}",
  "handles your contact details:": "对您联系方式的处理：",
  "isn’t taking orders right now": "现在不接单",
  "{storeDisplayName} isn’t taking orders right now": "{storeDisplayName}现在不接单",
  "may contain {value1}": "可能含有{value1}",
  "no allergens listed. Ask staff if you have an allergy.": "未标注过敏原。如有过敏请询问店员。",
  of: "/",
  "opens at {value1}": "{value1} 开始营业",
  "plus tax": "另加税",
  "registration no.": "登记号",
  "until {value1}": "营业至 {value1}",
  "resumes at {time}": "{time} 恢复",
  "Online pickup ordering is closed now.": "线上自取现已停止接单。",
  "Ordering from your phone is closed now.": "手机点单现已停止。",
  "A staff member can help you.": "店员可以为您服务。",
  "{amount} before tax": "税前 {amount}",
  "{base} Please try again shortly. If this keeps happening, ask a staff member.":
    "{base}请稍后再试。如果一直这样，请询问店员。",
  "{base} Try again in a moment.": "{base}请稍后再试。",
  "{base} Try again in about {minutes} minute{value1}.": "{base}请约 {minutes} 分钟后再试。",
  "{base} Try again shortly.": "{base}请稍后再试。",
  "{count} items": "{count} 件商品",
  "{item} quantity": "{item}的数量",
  "{name} allows at most {value1}.": "{name}最多可选 {value1} 份。",
  "{name} conflicts with another selected choice.": "{name}与另一个已选项冲突。",
  "Not available right now. Remove it to order the rest.": "现在不供应。删除它后才能点其他的菜。",
  "The choices for this item have changed. Remove it, then add it again.":
    "这道菜的选项已变化，请删除后重新选择加入。",
  "Added by another guest. Anyone at the table can remove it now.":
    "同桌其他客人添加。现在同桌任何人都可以删除它。",
  "Remove the dishes that aren’t available right now, then order.":
    "先删除现在不供应的菜，再下单。",
  "Remove the dishes that aren’t available right now, then check out.":
    "先删除现在不供应的菜，再结账。",
  "The choices for {name} have changed, so this round hasn’t been sent. {value1}, then add it again with the new choices.":
    "{name}的选项已变化，这一轮还没有下单。请{value1}，再按新的选项加入。",
  "The choices for {name} have changed. {notCharged} {value1}, then add it again with the new choices.":
    "{name}的选项已变化。{notCharged}请{value1}，再按新的选项加入。",
  "{name} isn’t available right now, so this round hasn’t been sent. {value1}, then tap Place order.":
    "{name}现在不供应，这一轮还没有下单。请{value1}后再点“下单”。",
  "{name} isn’t available right now. {notCharged} {value1} from your cart, then try again.":
    "{name}现在不供应。{notCharged}请从购物车{value1}后重试。",
  "{name} just sold out. {notCharged} {value1} from your cart, then try again.":
    "{name}刚刚售罄。{notCharged}请从购物车{value1}后重试。",
  "{name} just sold out. {value1} before checkout.": "{name}刚刚售罄。结账前请{value1}。",
  "{storeName} · Order": "{storeName} · 点单",
  "{store} keeps the phone number or email you gave only to contact you about this order, and deletes it 30 days after your order.":
    "{store}只会用您提供的手机号或邮箱就这笔订单联系您，并在下单 30 天后删除。",
  "{value1} allows at most {maximumSelections}.": "{value1}最多可选 {maximumSelections} 项。",
  "{value1} requires at least {minimumSelections}.": "{value1}至少要选 {minimumSelections} 项。",
  "← Back to menu": "← 返回菜单",
  Cart: "购物车",
  "Customer journey": "点单步骤",
  "1 item": "1 件商品",
  "Try again shortly.": "请稍后再试。",
  "Try again in {seconds} seconds.": "请 {seconds} 秒后再试。",
  "Please wait {seconds} seconds before trying again.": "请等 {seconds} 秒后再试。",
  "Checking your session. Please wait.": "正在检查您的会话，请稍候。",
  "Please wait before trying again.": "请稍后再试。",
  Refund: "退款",
  Voided: "已作废",
  Declined: "被拒",
  Pending: "处理中",
  Checking: "正在确认",
  Offline: "离线",
  "Show this pickup confirmation to staff at the pickup counter.":
    "请在取餐柜台向店员出示这个取餐确认。",
  "A question": "有问题想问",
  "Something for the table (water, cutlery, napkins)": "桌上需要东西（水、餐具、纸巾）",
  "A problem with my order": "我点的菜有问题",
  "We're ready to pay": "可以买单了",
  "Staff have been asked to come to your table": "已请店员到您的桌边",
  "Asked at {time} · {reason}": "{time} 呼叫 · {reason}",
  "Everyone at your table sees this. Someone will come over as soon as they can.":
    "同桌的人都能看到这条，店员会尽快过来。",
  "Sending…": "正在发送…",
  "No longer needed": "不需要了",
  "Need a staff member?": "需要店员吗？",
  "A staff member saw your request at {time}.": "店员已在 {time} 看到您的请求。",
  "Your request was withdrawn.": "您的请求已撤回。",
  "You’ve asked several times. You can ask again at {time}, or wave to a staff member.":
    "您已经呼叫了好几次，{time} 后可以再呼叫，也可以直接向店员示意。",
  "What do you need?": "需要什么？",
  "Please don’t share allergies here; tell the staff member when they arrive.":
    "过敏信息请不要通过这里告知，店员到了请当面说明。",
  "Ask staff to come to the table": "请店员过来",
  "You’re offline, so staff weren’t told. Please wave to a staff member.":
    "您已离线，店员没有收到通知。请直接向店员示意。",
  "We couldn’t reach the staff. Try again, or wave to a staff member.":
    "没能通知到店员。请重试，或直接向店员示意。",
  // Figma v1: the step number is drawn by the list itself.
  Pay: "付款",
  Review: "核对",
  // Figma v1: the pickup order's steps on the order page.
  "Accepted by the store": "门店已接单",
  "Being made": "制作中",
  "In progress": "进行中",
  "Order progress": "订单进度",
  "Payment received": "已收款",
  "Picked up": "已取餐",
  // Batch 48: Menu, dish pages and Cart while the table checks out (no more dishes for it).
  "Your table is paying the bill. Ask staff if you want to add more.":
    "这桌正在结账。如需加点，请找店员。",
  "Your table’s bill is paid. To order anything else, ask staff.":
    "这桌已结清。如需再点，请找店员。",
  "Your table is paying the bill": "这桌正在结账",
  "Ask staff if you want to add more.": "如需加点，请找店员。",
  "Your table’s bill is paid": "这桌已结清",
  "To order anything else, ask staff.": "如需再点，请找店员。",
  "See the bill": "查看账单",
  // Batch 55 (v15 b54 live): a bill staff closed when the guests left, on Menu, dish pages and Cart.
  "Staff closed your table’s bill": "店员已关闭本桌账单",
  "Nothing was charged. To order anything else, ask staff.": "未收取任何费用。如需再点，请找店员。",
  "Staff closed your table’s bill; nothing was charged. To order anything else, ask staff.":
    "店员已关闭本桌账单，未收取任何费用。如需再点，请找店员。",
  "What was paid stays paid, and the rest is not charged to you. To order anything else, ask staff.":
    "已付的款项不变，其余不向您收取。如需再点，请找店员。",
  "Staff closed your table’s bill: what was paid stays paid, and the rest is not charged to you. To order anything else, ask staff.":
    "店员已关闭本桌账单：已付的款项不变，其余不向您收取。如需再点，请找店员。",
  // Batch 55: a round's payment once staff closed the bill (never "On the table's bill").
  "Unpaid part not charged to you": "未付部分不向您收取",
  // Batch 55 review: the ended table's card after staff closed a bill some of which was paid.
  "Staff closed your table’s bill: what was paid stays paid, and the rest is not charged to you.":
    "店员已关闭本桌账单：已付的款项不变，其余不向您收取。",
  // Batch 56 (v15 b55 live): the guest who paid part of a bill staff closed keeps their receipt.
  // Batch 57 (v15 b56 live): a guest's phone payment has one name on every receipt — paid online
  // on a phone (在线付款), never a card swipe (刷卡 is the store's card machine only).
  "You paid {amount} online on this phone.": "您已在这部手机上在线付款 {amount}。",
  "Online by phone": "手机在线付款",
  "See your receipt": "查看您的收据",
  "Your receipt": "您的收据",
  "Your table’s whole bill": "本桌全部账单",
  "The dishes you paid for": "您付款的菜品",
  "Part {number} of your table’s bill": "本桌账单的第\u00a0{number}\u00a0份",
  "Part {number} of {count} of your table’s bill":
    "本桌账单共\u00a0{count}\u00a0份，这是第\u00a0{number}\u00a0份",
  "Total paid by you": "您实付合计",
  "Amount charged": "付款金额",
  // Batch 61: "you", so it never reads like the table's 退款后实付 on the same receipt.
  "You paid after refunds": "退款后您实付",
  "Paid after refunds": "退款后已付",
  "This receipt is for your payment only. Staff closed the rest of your table’s bill; it is not charged to you.":
    "这张收据只包括您的付款。本桌账单的其余部分已由店员关闭，不向您收取。",
  "This receipt is for your payment only, not your table’s whole bill.":
    "这张收据只包括您的付款，不是本桌的全部账单。",
  "We couldn’t load your receipt. Check your connection and try again.":
    "暂时没能加载您的收据，请检查网络后再试。",
  // Batch 57 (Q36): refunds of the payer's own payment, on their own receipt and every tab.
  // Batch 60 (v15 b59 live): what Payment confirmed is said as done (已退回), and only what is
  // still on its way as on its way (正在退回).
  "You paid {amount} online on this phone. All of it went back to your card.":
    "您已在这部手机上在线付款 {amount}。这笔款项已全部退回您的卡。",
  "You paid {amount} online on this phone. All of it is on its way back to your card.":
    "您已在这部手机上在线付款 {amount}。这笔款项正在全部退回您的卡。",
  "You paid {amount} online on this phone. {refund} went back to your card, so you paid {net}.":
    "您已在这部手机上在线付款 {amount}。{refund} 已退回您的卡，您实付 {net}。",
  "You paid {amount} online on this phone. {refund} is on its way back to your card, so in the end you pay {net}.":
    "您已在这部手机上在线付款 {amount}。{refund} 正在退回您的卡，退回后您实付 {net}。",
  "You paid {amount} online on this phone. {done} went back to your card and {pending} is on its way, so in the end you pay {net}.":
    "您已在这部手机上在线付款 {amount}。{done} 已退回您的卡，{pending} 正在退回，退回后您实付 {net}。",
  "Refunded to your card": "已退回您的卡",
  "On its way back to your card": "正在退回您的卡",
  "Refunds of your payment": "您这笔付款的退款",
  "On {date}, {amount} went back to your card. Your bank may take a few days to show it.":
    "{date}，{amount} 已退回您的卡。银行可能要过几天才显示。",
  "{amount} is on its way back to your card (sent {date}). Your card issuer has not confirmed it yet.":
    "{amount} 正在退回您的卡（{date} 发出），发卡银行还没有确认。",
  "A refund of {amount} sent on {date} did not go through, so nothing went back to your card. Please ask staff.":
    "{date} 发出的 {amount} 退款没有成功，没有钱退回您的卡。请找店员。",
  // A no-break space keeps 份 with its number on a narrow round card.
  // Batch 56: a round's payment while staff's equal parts are being paid (the bill still open).
  "{paid} of {count} parts paid": "{count}\u00a0份付了 {paid}\u00a0份",
  "{paid} of {count} parts paid; the rest not charged to you":
    "{count}\u00a0份付了 {paid}\u00a0份，其余不向您收取",
  "Cash rounding": "现金取整",
  "Item prices are before tax. ": "菜品价格为税前价格。",
  "The table paid once at the end.": "这桌已在最后一起付清。",
  "Ask a staff member for the bill first; then you can pay it here.":
    "请先找店员要账单，然后就可以在这里付款。",
  "This table has already been paid.": "这桌已经付过款了。",
  "The bill just changed. It has been read again: check it and pay again.":
    "账单刚刚有变动，已重新读取，请核对后再付款。",
  "Someone else at your table is paying the bill right now.": "同桌的另一位客人正在付款。",
  "Your payment is still being processed. Check again in a moment.":
    "您的付款还在处理中，请稍后再查看。",
  "This phone isn’t part of the table any more. Ask a staff member for help.":
    "这部手机已不在这桌的名单里，请找店员帮忙。",
  "We couldn’t check the bill just now. This page tries again by itself.":
    "暂时没能读到账单，这一页会自己再试。",
  "We couldn’t reach the payment service. Check your connection and try again.":
    "暂时连不上支付服务，请检查网络后再试。",
  "Your table’s order": "本桌消费",
  "Total paid": "实付合计",
  "Paid by": "付款方式",
  "Card at the table": "桌边刷卡",
  "Thank you! Your table is paid in full.": "谢谢！本桌已全部付清。",
  "Pay the bill": "结账付款",
  "Paying {amount} for the whole table, tip included.": "正在为整桌支付 {amount}（含小费）。",
  "Paying {amount} for the whole table.": "正在为整桌支付 {amount}。",
  "Paying {amount} for part {number}.": "正在为第 {number} 份付 {amount}。",
  "Decline simulated payment": "拒绝模拟付款",
  "Confirming your payment…": "正在确认付款…",
  "Preparing the secure card form…": "正在准备安全付款表单…",
  "The payment didn’t go through. You can try again with another card.":
    "付款没有成功，可以换一张卡再试。",
  "Tip (once, for the whole table)": "小费（整桌只选一次）",
  "{percent}% · {amount}": "{percent}% · {amount}",
  "Starting your payment…": "正在发起付款…",
  "Pay {amount}": "支付 {amount}",
  Cash: "现金",
  "Card payment isn’t available on this phone. Ask a staff member to take the payment.":
    "这部手机暂时不能在线付款，请找店员收款。",
  "Choose a tip to pay": "请选择小费后付款",
  "Other amount": "其他金额",
  "Enter the tip to pay": "请输入小费后付款",
  "Enter an amount in dollars.": "请输入金额（加元）。",
  "A tip can be at most the bill before tax ({amount}).": "小费最多为税前账单金额（{amount}）。",
  "Choose a tip first": "请先选择小费",
  "{name} {price} per person · {count} at this table (added by staff).":
    "{name} 每位 {price} · 本桌 {count} 位（由店员按人数加上）。",
  "Per-person charge": "按人数收费",
  "Other charge": "其他费用",
  "Added at": "添加时间",
  "Pay a staff member on the card machine.": "请向店员用刷卡机付款。",
  "The restaurant has just stopped taking tips. Check the bill and pay it without a tip.":
    "餐厅刚刚停止收小费。请核对账单，不加小费付款。",
  "The tip choices just changed. Choose a tip again to pay.":
    "小费选项刚刚变了，请重新选择后付款。",
  "The menu was just updated": "菜单刚刚更新",
  "Your table was changed": "您这桌换了桌",
  "Staff moved your party to another table while you were paying, so you haven’t been charged. Go back to checkout to pay at your new table.":
    "付款时店员把您换到了另一张桌，这次没有扣款。请回到结账，在新桌上付款。",
  "Staff moved your party to another table while you were paying, so you haven’t been charged.":
    "付款时店员把您换到了另一张桌，这次没有扣款。",
  "This round can’t be paid now that you’re at another table. Put its dishes back in your cart, then check out again.":
    "您已换桌，这一轮不能再付款。请把菜放回购物车，再重新结账。",
  "The restaurant just updated its menu, so we priced your order again. Nothing was sent or charged. Check the total, then continue.":
    "餐厅刚更新了菜单，我们已为您重新计价。订单尚未发送，也没有收费。请核对总价后继续。",
  "The price we held for you ran out while you waited, so we priced your order again. Nothing was sent or charged. Check the total, then continue.":
    "为您保留的价格在等待时已到期，我们已重新计价。订单尚未发送，也没有收费。请核对总价后继续。",
  "The restaurant stopped taking tips": "餐厅已停止收小费",
  "The restaurant updated its menu while you were checking out, so you haven’t been charged. Go back to checkout to see your total and pay.":
    "您结账时餐厅更新了菜单，因此没有向您收费。请返回结账页查看总价后再付款。",
  "The restaurant updated its menu while you were checking out, so you haven’t been charged. Pay for your order from your table page.":
    "您结账时餐厅更新了菜单，因此没有向您收费。请在本桌页面付款。",
  "Tips were turned off while you were checking out, so this order hasn’t been charged. Go back to checkout to pay without a tip.":
    "您结账时门店关闭了小费，这一单没有扣款。请回到结账页，不加小费付款。",
  Closed: "不营业",
  "closed today": "今天不营业",
  today: "今天",
  tomorrow: "明天",
  "last orders {time}": "厨房 {time} 停止接单",
  "Holidays this week": "本周节假日",
  "Holidays and special hours this week": "未来 7 天的节假日和特殊营业时间",
  "Opens {day} at {time}": "{day} {time} 开门",
  "opens {day} at {time}": "{day} {time} 开门",
  "Holiday · closed": "节假日 · 不营业",
  "Holiday hours": "节假日营业时间",
  "Special hours": "特殊营业时间",
  "The store is closed today for a holiday.": "今天是节假日，门店不营业。",
  "The store is closed today.": "门店今天不营业。",
  "Order again": "再来一份",
  "Order one more {name}": "再来一份{name}",
  "{name} can’t be added as it was ordered — the menu has changed.":
    "{name}无法按原样再点，菜单已有变化。",
  "Choose it from the menu": "去菜单里重新选",
  "One more {name} is in your cart.": "已把一份{name}加入您的购物车。",
  "This table already ordered {count} of these.": "这桌已经点过 {count} 份。",
  "Your table ordered {count}": "本桌已点 {count} 份",
  "Last orders {time}": "厨房 {time} 停止接单",
  "Kitchen stopped taking orders at {time}": "厨房 {time} 已停止接单",
  "Last orders": "停止接单",
  "The kitchen has stopped taking orders for today.": "厨房今天已停止接单。",
  "You can’t send a new order from your phone now. To add something, ask a staff member.":
    "现在不能用手机下新单。要加菜请找店员。",
  "The store isn’t taking new orders right now — it’s closed, or the kitchen has stopped taking orders for today — so this order hasn’t been charged. To add something, ask a staff member.":
    "门店现在不接新单（已打烊，或厨房今天已停止接单），这一单没有扣款。要加菜请找店员。",
  "The kitchen has taken all the pickup orders it can make this hour, so this order hasn’t been charged. You can try again later, or order at the counter.":
    "厨房这一小时能做的自取订单已经排满，这一单没有扣款。可以稍后再试，或到柜台点单。",
  "It stopped before payment started (it closed, or the kitchen stopped taking orders for today), so this order hasn’t been charged. To add something, ask a staff member.":
    "付款开始前门店已停止接单（已打烊，或厨房今天已停止接单），这一单没有扣款。要加菜请找店员。",
  "The kitchen stopped taking orders at {time}": "厨房 {time} 已停止接单",
  "kitchen stopped taking orders at {time}": "厨房 {time} 已停止接单",
  "Paying {amount} for part {number}, tip included.": "正在为第 {number} 份付 {amount}（含小费）。",
  "Your table split the bill evenly in {count} parts.": "这桌平均分成 {count} 份。",
  "Your table split the bill by rounds, in {count} parts.": "这桌按轮次分成 {count} 份。",
  "Your table split the bill by dish, in {count} parts.": "这桌按菜分成 {count} 份。",
  shared: "平分",
  "Pay one part; you can pay another one after it.": "每次付一份，付完可以再替同桌付另一份。",
  "Which part you pay": "您付哪一份",
  "Part {number} · {amount}": "第 {number} 份 · {amount}",
  paid: "已付",
  "being paid": "正在付",
  // Batch 57 (v15 b56 live): parts paid said one way across Your table (as on the round cards).
  "{paid} of {count} parts paid · {amount} to go":
    "{count}\u00a0份付了 {paid}\u00a0份 · 还差 {amount}",
  "Tip (for your part)": "小费（按您这一份）",
  "Every part of the bill is paid ({count} parts). Thank you!": "账单 {count} 份都已付清，谢谢！",
  "Still to pay": "还需支付",
  "The table is paying the bill in parts: {paid} of {count} parts paid. Cash at the counter is rounded to the nearest 5\u00a0cents; card and phone payments are not.":
    "这桌分份付款：{count}\u00a0份付了 {paid}\u00a0份。在柜台付现金按 5\u00a0分取整，刷卡和手机付款不取整。",
  "The table is paying by dish; {paid} paid so far. Cash at the counter is rounded to the nearest 5\u00a0cents; card and phone payments are not.":
    "这桌按菜付款，已付 {paid} 笔。在柜台付现金按 5\u00a0分取整，刷卡和手机付款不取整。",
  "The table paid in one payment.": "这桌已一笔付清。",
  "Cash is rounded to the nearest 5\u00a0cents; card and phone payments are not rounded.":
    "现金按 5\u00a0分取整，刷卡和手机付款不取整。",
  "The table paid by dish, in {paid} payments.": "这桌已按菜分 {paid} 笔付清。",
  "The table paid the bill in {count} parts.": "这桌已分 {count} 份付清。",
  "Staff closed your table’s bill: the table paid by dish ({paid} paid), and the rest is not charged to you.":
    "店员已关闭本桌账单：这桌按菜付了 {paid} 笔，其余不向您收取。",
  "Staff closed your table’s bill: the table paid {paid} of the {count} parts, and the rest is not charged to you.":
    "店员已关闭本桌账单：这桌 {count} 份付了 {paid} 份，其余不向您收取。",
  "Staff closed your table’s bill: what the table paid stays paid, and the rest is not charged to you.":
    "店员已关闭本桌账单：已付的款项不变，其余不向您收取。",
  // Batch 59 (v15 b58 live, L58R B): a part staff gave back in full is not called paid.
  "Staff closed your table’s bill: the table paid {paid} of the {count} parts (payments for {refunded} more went back in full), and the rest is not charged to you.":
    "店员已关闭本桌账单：这桌 {count} 份付了 {paid} 份（另有 {refunded} 份付款已全部退回），其余不向您收取。",
  "Staff closed your table’s bill: payments for {refunded} of the {count} parts went back in full; nothing is charged to you.":
    "店员已关闭本桌账单：这桌 {count} 份中有 {refunded} 份付款已全部退回，不向您收取。",
  "Staff closed your table’s bill: what was paid went back in full; nothing is charged to you.":
    "店员已关闭本桌账单：已付的款项已全部退回，不向您收取。",
  "What was paid went back in full; nothing is charged to you. To order anything else, ask staff.":
    "已付的款项已全部退回，不向您收取。如需再点，请找店员。",
  "Staff closed your table’s bill: what was paid went back in full; nothing is charged to you. To order anything else, ask staff.":
    "店员已关闭本桌账单：已付的款项已全部退回，不向您收取。如需再点，请找店员。",
  "Refunded in full; not charged to you": "已全部退回，不向您收取",
  // Batch 60 (b58/b59 known limit): a round paid by dish whose payment staff gave back (with
  // "Refunded in full" 已全额退款 and "Partly refunded" 部分退款, as the pickup receipt says them).
  "Partly refunded; you paid {amount} after refunds": "部分退款，退款后您实付 {amount}",
  "{refunded} of {count} parts refunded in full":
    "{count}\u00a0份中有 {refunded}\u00a0份已全部退回",
  "{paid} of {count} parts paid, {refunded} refunded in full":
    "{count}\u00a0份付了 {paid}\u00a0份，{refunded}\u00a0份已全部退回",
  "Payments for {refunded} of the parts went back in full.": "其中有 {refunded} 份付款已全部退回。",
  "Staff closed your table’s bill; nothing was charged.": "店员已关闭本桌账单，未收取任何费用。",
  "Rest of the bill": "其余账款",
  "The bill": "账单",
  "Not charged to you": "不向您收取",
  "The table paid by dish, {paid} paid; nothing is left to pay.":
    "这桌按菜付了 {paid} 笔，已无需再付。",
  "The table paid {paid} of the {count} parts; nothing is left to pay.":
    "这桌 {count} 份付了 {paid} 份，已无需再付。",
  "Staff have paused joining by scan at this table. Ask staff, or the person who joined first, for the table’s join code.":
    "店员暂停了这桌的扫码加入。请向店员或先入桌的人要入桌码。",
  "This table isn’t open yet. Please ask staff to seat you.": "这张桌还没开台，请找店员。",
  "This table is paying the bill, so no one new can join. Please ask staff.":
    "这张桌正在结账，不能再加入。请找店员。",
  "Many phones joined this table just now. Please ask staff for help.":
    "这张桌刚加入了很多手机，请找店员帮忙。",
  "Tap to join the people at this table. You don’t need an account.":
    "点一下就能和同桌的人一起点餐，不用注册账号。",
  "We couldn't confirm that. Check your cart before adding it again.":
    "没能确认是否加上了。再加之前请先看看购物车。",
  "You’re offline. Nothing was added.": "您已离线，没有加入。",
  "Add {name} to your cart": "把{name}加入购物车",
  "I have a join code": "我有入桌码",
  "Ask staff, or the person who joined your table first, for the table’s join code.":
    "请向店员或先入桌的人要入桌码。",
  "Join with this code": "用入桌码加入",
  "Look at the menu first": "先看看菜单",
  "Waiting for staff to confirm": "等店员确认",
  "This is the first round from this phone, so staff confirm it before the kitchen.":
    "这是这台手机的第一轮，店员确认后再送厨房。",
  "Many rounds were sent just now, so staff confirm this one before the kitchen.":
    "刚才送出了很多轮，这一轮由店员确认后再送厨房。",
  "It is not charged until it goes to the kitchen.": "送厨房之前不计入账单。",
  "Choose {part}": "请选择{part}",
  "Ask staff about allergens": "过敏原请询问店员",
  "No allergens listed": "未标注过敏原",
  // WP-2423 item 6: at a table that pays at the end, a round is placed from the cart in one tap.
  "Place order": "下单",
  "Place order · {total}": "下单 · {total}",
  "Placing your order…": "正在下单…",
  Continue: "继续",
  "This also places 1 item another guest added.": "会一起下单同桌其他人加的 1 样。",
  "This also places {count} items other guests added.": "会一起下单同桌其他人加的 {count} 样。",
  "Check your table": "查看本桌",
  "We couldn’t place your order, so nothing was sent. Try again, or tell a staff member what you’d like.":
    "这一单没有下成，什么都没有发出去。请重试，或者告诉店员您想点什么。",
  "The store stopped taking orders": "门店已停止接单",
  "Your cart changed while you were checking out, so nothing was placed. Check it, then continue.":
    "您结账时购物车有变化，所以没有下单。请看一下再继续。",
  "Your last order was placed.": "上一单已下单。",
  "Your last order was placed. Staff confirm it first.": "上一单已下单，店员确认后开始做。",
  "The dishes below are still in your cart and haven’t been ordered.":
    "下面这些菜还在购物车里，还没有下单。",
  "We couldn’t confirm your order was placed. Try again — it is never placed twice. You can also tell a staff member what you’d like.":
    "没能确认下单成功。请重试，不会重复下单；也可以直接告诉店员。",
  "We couldn’t confirm your order was placed. Try again — it is never placed twice.":
    "没能确认下单成功。请重试，不会重复下单。",
  "The price changed since you added this. It now comes to {total} with tax.":
    "价格有变动，现在是 {total}（含税）。",
  "This order comes to {total} with tax.": "这一单共 {total}（含税）。",
  "This order comes to {total} with tax and fees.": "这一单共 {total}（含税和费用）。",
  "Someone at your table just placed this order.": "同桌刚刚下单了这些菜。",
  "Tax is added to your table’s bill.": "税会加在这桌的账单上。",
  "Prices and tax are on your table’s bill.": "价格和税会显示在这桌的账单上。",
  "Someone at your table is placing an order. Try again in a moment.":
    "同桌有人正在下单，请稍等再试。",
  "Someone at your table is placing an order": "同桌有人正在下单",
  "Someone at your table is placing an order.": "同桌有人正在下单。",
  "Someone at your table just changed the cart.": "同桌有人刚改了购物车。",
  "{name} wasn’t added. Tap + again in a moment.": "{name}还没加入购物车，请稍后再点 +。",
  "Order placed.": "已下单。",
  "Order placed. Staff confirm it first.": "已下单，店员确认后开始做。",
  // WP-2423 item 2: every wait ends in a state with a next action, and says what was charged only
  // when it knows.
  "We couldn’t start your payment": "暂时无法开始付款",
  "This order hasn’t been charged, and it hasn’t gone to the kitchen.":
    "这一单没有扣款，也还没有送到厨房。",
  "Try again in a moment. If it still doesn’t work, ask a staff member: they can take your order and payment.":
    "请稍后再试。如果还是不行，请找店员，他们可以帮您下单和收款。",
  "Your dishes are saved on your table page and go to the kitchen once paid.":
    "您的菜已保存在这桌页面，付款后才送厨房。",
  "Still working on it. This order hasn’t been charged.": "还在处理，请稍等。这一单没有扣款。",
  "Still working on it.": "还在处理，请稍等。",
  "Your payment is still being set up": "付款还在准备中",
  "This order hasn’t been charged.": "这一单没有扣款。",
  "You haven’t been charged for it. See your table, or ask a staff member for help.":
    "这一单没有扣款。请查看本桌，或请店员帮忙。",
  "We can’t confirm where your payment stands": "暂时无法确认付款状态",
  "If you already entered your card, check the result first and don’t pay again. If you haven’t, you can continue.":
    "如果您已经输入过银行卡，请先查看结果，不要重复付款；如果还没有，可以继续付款。",
  "Your order needs checking again": "这一单需要重新确认",
  "This order hasn’t been charged. Go back to check out again.": "这一单没有扣款。请返回重新结账。",
  "This order hasn’t been charged. Pay for it from your table page.":
    "这一单没有扣款。请在本桌页面付款。",
  "Tips were turned off while you were checking out, so this order hasn’t been charged. Pay for it from your table page, without a tip.":
    "您结账时门店关闭了小费，这一单没有扣款。请在本桌页面付款，不加小费。",
  "Your table’s cart just changed, maybe because a round is being sent for your table. Wait a moment while this page checks.":
    "您这桌的购物车刚刚有变化，可能有人正在为这桌下单。请稍等，页面正在核对。",
  "Your table’s cart changed, so nothing was placed yet. Check it, then tap Place order.":
    "同桌的购物车有变化，还没有下单。请看一下再点“下单”。",
  "We can’t show this payment on this phone": "这台手机无法显示这笔付款",
  "Ask a staff member to check it before you pay again.": "再次付款前，请先请店员核对。",
  "Check your connection and try again.": "请检查网络后重试。",
  "The secure card form didn’t load": "安全付款表单没有加载出来",
  "This payment hasn’t been charged. Try again, or ask a staff member to take your payment.":
    "这笔没有扣款。请重试，或请店员帮您收款。",
  "The secure card form didn’t load. If you already entered your card, ask a staff member to check before paying again. Otherwise try again.":
    "安全付款表单没有加载出来。如果您已经输入过银行卡，请先请店员核对，不要重复付款；否则请重试。",
  "Don’t pay again: ask a staff member to check this payment.":
    "请不要重复付款，可以请店员帮您核对。",
  "We couldn’t start the payment just now. This payment hasn’t been charged. Try again, or ask a staff member to take payment.":
    "暂时无法开始付款，这笔没有扣款。请重试，或请店员帮您收款。",
  "This is taking longer than usual. Don’t pay again: ask a staff member to check this payment.":
    "比平时慢一些。请不要重复付款，可以请店员帮您核对。",
  "Your payment hasn’t started": "付款还没有开始",
  "This order hasn’t been charged. Go back to check out again, or ask a staff member.":
    "这一单没有扣款。请返回重新结账，或请店员帮忙。",
  "We couldn’t start your checkout. This order hasn’t been charged. Try again.":
    "暂时无法开始结账，这一单没有扣款。请重试。",
  "less than a minute": "不到 1 分钟",
  "about 1 hour": "约 1 小时",
  "Ask staff about allergens in your choices.": "所选菜品的过敏原请询问店员。",
  "Your choices: no allergens listed. Ask staff if you have an allergy.":
    "所选菜品：未标注过敏原。如有过敏请询问店员。",
  "Your choices: {allergens}.": "所选菜品：{allergens}。",
  "{store} takes dine-in orders only": "{store}只做堂食",
  "Pickup orders aren’t taken here. To eat in, scan the QR code on your table or ask a staff member for a table.":
    "本店不接自取单。要在店里用餐，请扫桌上的二维码，或请店员安排桌位。",
  "Back to your table": "回到本桌",
  "Back to the menu": "回到菜单",
  "Staff took this round off the bill. It is not charged.": "店员已从账单删除这一轮，不收费。",
  "This round is still on the table's bill. Ask staff to take it off.":
    "这一轮仍在本桌账单上，请让店员删除。",
  "Taken off the bill · not charged": "已从账单删除 · 不收费",
  "Sold out · taken off the bill, not charged": "已售罄 · 已从账单删除，不收费",
  "{name} is sold out today.": "{name}今天已售罄。",
  "Taken off the bill": "已从账单删除",
  "Staff took off 1 charge. It isn’t charged.": "店员撤下了 1 项收费，不收费。",
  "Staff took off {count} charges. They aren’t charged.": "店员撤下了 {count} 项收费，不收费。",
  "Your table moved to table {table}": "您这桌已换到 {table} 桌",
  "Staff moved your party from table {from} to table {table}. Keep ordering and paying on this phone.":
    "店员已把您从 {from} 桌换到 {table} 桌，继续用这部手机点餐和付款即可。",
  "Your table was merged into table {table}": "您这桌已并到 {table} 桌",
  // Batch 46 (v15 b45 live): a party that had ordered nothing isn't told its orders went along.
  "Staff joined your party to table {table}. Scan the code on table {table} to keep ordering and paying together.":
    "店员已把您并到 {table} 桌。请扫 {table} 桌的桌台二维码继续点餐和一起付款。",
  "Staff moved your party to table {table}. Scan the code on table {table} to keep ordering and paying together.":
    "店员已把您这桌换到 {table} 桌。请扫 {table} 桌的桌台二维码，继续一起点单和付款。",
  "See the receipt": "查看收据",
  "Staff joined your party to table {table}. Everything your table ordered is on that table's bill. Scan the code on table {table} to keep ordering and paying together.":
    "店员已把您并到 {table} 桌，您点过的菜都在那桌的账单上。请扫 {table} 桌的桌台二维码继续点餐和一起付款。",
  "Staff moved your party to table {table}. Everything your table ordered moved with you. Scan the code on table {table} to keep ordering and paying together.":
    "店员已把您这桌换到 {table} 桌，已点的菜和账单都一起转过去了。请扫 {table} 桌的桌台二维码，继续一起点单和付款。",
  "isn’t taking orders yet": "暂时还不能下单",
  // WP-2423 item 13 ②
  "isn’t taking new orders right now": "现在不接新订单",
  "Please ask a staff member for help.": "请询问店员。",
  "This store is still getting ready. Please ask a staff member, or try again later.":
    "这家店还在准备中。请询问店员，或稍后再试。",
  // WP-2423 取舍 18 DEC-MEMBER-POINTS
  "The points for this order are still yours. Open this receipt on this phone before {time} to finish.":
    "这单的积分还是您的。在 {time} 之前用这部手机打开这张收据，就可以继续。",
  "Enter a 10-digit Canadian or US mobile number.": "请输入 10 位加拿大或美国手机号码。",
  "That code isn’t right. Check the text and try again.": "验证码不对。请看一下短信再试。",
  "That code has ended. Ask for a new one.": "验证码已失效，请重新获取。",
  "Too many tries for now. Try again in {minutes} min.": "尝试次数太多，请 {minutes} 分钟后再试。",
  "This restaurant doesn’t offer points right now.": "这家餐厅目前没有积分活动。",
  "We can’t send a code right now.": "现在发不了验证码。",
  "We couldn’t do that. Check your connection and try again.": "没有成功。请检查网络后再试。",
  "We use your phone number only to text you a sign-in code and to tell you before your points expire. You can leave and delete it any time.":
    "手机号只用来发登录验证码，以及在积分过期前通知您。您可以随时退出并删除。",
  "Also text me offers from this restaurant. Optional; you can stop any time.":
    "也给我发这家餐厅的优惠短信（可选，随时可以取消）。",
  "Code from the text": "短信里的验证码",
  "Text me a code": "发验证码给我",
  "Send another code": "再发一次验证码",
  "You’re a member": "您已是会员",
  "{points} points added for this order.": "这单已加 {points} 分。",
  "You’re signed in.": "您已登录。",
  "See your points": "查看我的积分",
  "No problem. You can still add this order’s points on this phone until {time}.":
    "没关系。在 {time} 之前，您还可以用这部手机加上这单的积分。",
  "Join now": "现在加入",
  "Add {points} points for this order": "给这单加 {points} 分",
  "Join and earn {points} points on this order": "加入会员，这单可以积 {points} 分",
  "Add {points} points for this order (after the refund)": "给这单加 {points} 分（已扣除退款部分）",
  "Join and earn {points} points on this order (after the refund)":
    "加入会员，这单可以积 {points} 分（已扣除退款部分）",
  "Which part did you pay?": "您付的是哪一份？",
  "Part {number} · {points} points": "第 {number} 份 · {points} 分",
  "Add my points": "加上我的积分",
  "Join and add my points": "加入并加上积分",
  "Not now": "以后再说",
  "Sign in": "登录",
  "Have points? Sign in to use them": "有积分？登录后可以使用",
  "{points} points used on this bill.": "这张账单已用 {points} 分。",
  "The bill has been split. Ask a staff member to put it back on one bill to use points.":
    "账单已经分开了。要用积分，请店员改回一张账单。",
  "You don’t have that many points any more.": "您的积分已经不够了。",
  "This bill is already settled.": "这张账单已经结清。",
  "Someone at your table is paying now. Try again if they stop.":
    "同桌有人正在付款。如果对方没有付，可以再试。",
  "You have {points} points": "您有 {points} 分",
  "Confirm using points": "确认使用积分",
  "Use {points} points for {amount} off the dishes? Tax is worked out on what’s left. You can’t undo this yourself.":
    "用 {points} 分抵菜品 {amount}？税按剩下的金额计算。确认后您不能自己撤销。",
  "Use {points} points to get {dish} free? You can’t undo this yourself.":
    "用 {points} 分免费换{dish}？确认后您不能自己撤销。",
  "Use my points": "使用积分",
  "Keep my points": "先不用",
  "Points to use": "要用的积分",
  "{points} points, {amount} off": "{points} 分，抵 {amount}",
  "Use points": "用积分",
  "You can use points from {points} points, on dishes not already discounted.":
    "满 {points} 分可以使用，只能抵没有打过折的菜。",
  "{dish} free for {points} points": "{points} 分免费换{dish}",
  "Earned on an order": "点餐获得",
  "Used on a bill": "抵扣账单",
  "Taken back after a refund": "退款后扣回",
  "Returned: the bill wasn’t paid": "账单未付，已退回",
  "Returned after a refund": "退款后退回",
  "Gone when you left": "退出时作废",
  Expired: "已过期",
  "Loading your points": "正在读取您的积分",
  "Scan the QR code at your table to see your points.": "请扫桌上的二维码查看积分。",
  "We couldn’t load your points. Check your connection and try again.":
    "读取不到积分。请检查网络后再试。",
  "You’ve left. Your phone number is deleted.": "您已退出，手机号已删除。",
  "Sign in or join with your mobile number.": "用手机号登录或加入。",
  "This restaurant doesn’t offer points right now. If you’re a member, sign in to see your points or leave.":
    "这家餐厅目前没有积分活动。如果您是会员，可以登录查看积分或退出。",
  "{points} points": "{points} 分",
  "Number ending in {last4}": "手机尾号 {last4}",
  "{points} points are owed from a refunded order. New points pay this off first.":
    "因退款欠 {points} 分。之后获得的积分会先抵这部分。",
  "Your points expire on {date}. Earn or use any before then to keep them.":
    "您的积分将于 {date} 过期。在此之前积分或使用即可保留。",
  "Your points expire on {date} if you don’t earn or use any before then.":
    "如果在 {date} 之前没有积分或使用，积分将过期。",
  "This restaurant doesn’t offer points right now. Your points stay yours.":
    "这家餐厅目前没有积分活动。您的积分还在。",
  "How points work": "积分怎么用",
  "{earn} points for every $1 of dishes you pay for. {redeem} points take $1 off dishes, from {minimum} points. Tax, tips and discounted dishes don’t earn.":
    "菜品每付 $1 得 {earn} 分。{redeem} 分抵 $1 菜品，满 {minimum} 分可用。税、小费和免单或打折的部分不积分。",
  "Dishes you can get with points": "可以用积分换的菜",
  "{dish} · {points} points": "{dish} · {points} 分",
  "Your points history": "积分记录",
  "Nothing yet.": "还没有记录。",
  "Text me offers from this restaurant. Optional; you can stop any time.":
    "给我发这家餐厅的优惠短信（可选，随时可以取消）。",
  "Sign out": "退出登录",
  "Leave and delete my details": "退出会员并删除资料",
  "Confirm leaving": "确认退出",
  "Your phone number is deleted right away and your {points} points are gone. If you join again you start at 0. This can’t be undone.":
    "手机号会马上删除，您的 {points} 分会作废。再次加入从 0 分开始。这一步不能撤销。",
  "Leave and delete": "退出并删除",
  "Stay a member": "继续做会员",
  "Your points": "我的积分",
  "Points used": "积分抵扣",
  "Taken off by the restaurant": "店家减免",
  "Points used (already taken off)": "积分抵扣（已减去）",
  "Alcohol 19+": "酒水 · 19 岁以上",
  "Served 9 am to 2 am": "9:00 至次日 2:00 供应",
  "Alcohol is served from 9 am to 2 am.": "酒水供应时间为 9:00 至次日 2:00。",
  "This contains alcohol. You must be 19 or older to order it, and staff may ask for ID when they serve it.":
    "含酒精。须年满 19 岁才能点，上酒时店员可能查看证件。",
  // WP-2423 M03: dishes ordered once; an emptied cart says where they went.
  "Already ordered": "已经下单",
  "These dishes are in order {number}. Open it to see whether it’s paid and when it’s ready. To order something else, add dishes from the menu.":
    "这些菜已经在订单 {number} 里。打开订单可查看是否已付款、何时可取。想再点别的，请从菜单添加。",
  "Order closed": "订单已关闭",
  "Order {number} was closed and won’t be made. Open it to see its payment.":
    "订单 {number} 已关闭，不会制作。打开订单可查看付款情况。",
  "Order {number} was closed and won’t be made. To order these dishes again, remove them from your cart and add them again from the menu.":
    "订单 {number} 已关闭，不会制作。想再点这些菜，请先从购物车删除，再从菜单重新添加。",
  "The dishes in your cart are already in order {number}, so they can’t be checked out again. Open the order to see whether it’s paid and when it’s ready. To order something else, remove these dishes first.":
    "购物车里的这些菜已经在订单 {number} 里，不能再次结账。打开订单可查看是否已付款、何时可取。想再点别的，请先删除这些菜。",
  "It wasn’t sent to the kitchen.": "没有送去厨房。",
  "Your dishes are back in your cart.": "菜已经放回购物车。",
  "1 dish can’t be ordered right now, so it wasn’t put back.": "有 1 道菜现在不能点，没有放回。",
  "{count} dishes can’t be ordered right now, so they weren’t put back.":
    "有 {count} 道菜现在不能点，没有放回。",
  "Go to your cart": "去购物车",
  "Payment stopped": "付款已停止",
  "Round cancelled": "这一轮已取消",
  "The restaurant cancelled this round before it was paid. Nothing was charged.":
    "餐厅在付款前取消了这一轮。没有扣款。",
  "Your cart is empty now. Put these dishes back to order them again, or choose from the menu.":
    "购物车现在是空的。可以把这些菜放回去重新下单，或从菜单选择。",
  "These dishes can’t be put back right now. Check the order’s status first.":
    "这些菜现在不能放回。请先查看订单状态。",
  "The dishes couldn’t be put back. Check your connection and try again.":
    "菜没能放回。请检查网络后再试。",
  "Putting dishes back…": "正在放回…",
  "These dishes were already put back in your cart earlier. Nothing was added this time.":
    "这些菜之前已经放回过购物车，这次没有再添加。",
  "Put these dishes back in my cart": "把这些菜放回购物车",
  "These dishes were already ordered (order {number}). Nothing new was charged.":
    "这些菜已经下过单（订单 {number}），这次没有新的扣款。",
  "These dishes were already ordered. Nothing new was charged.":
    "这些菜已经下过单，这次没有新的扣款。",
  "Some of your table’s dishes are waiting for staff to confirm them. Ask staff to confirm them, then pay.":
    "您这桌有菜品正在等店员确认。请先请店员确认，再付款。",
  "Still adding; the restaurant's system is busy. No need to tap again.":
    "还在加入，餐厅系统有点忙，不用再按。",
  "Checking your payment — don’t pay again": "正在确认付款，请不要重复付款",
  "We’re checking your payment. This page updates by itself.": "正在确认您的付款，本页会自动更新。",
  "Check now": "立即查看",
  "Time to pay ran out": "付款时间已过",
  "This order is being cancelled and you haven’t been charged.": "这笔订单正在取消，您没有被扣款。",
  "This page updates by itself.": "本页会自动更新。",
  "Your order was cancelled and you haven’t been charged.": "订单已取消，没有扣款。",
  "Staff already took payment": "店员已收款",
  "This round was paid with staff at your table, so there’s nothing to pay here. Your phone wasn’t charged.":
    "这一轮已由店员在桌边收款，这里不用再付。您的手机没有扣款。",
  // Batch 72 (DEC-UNPAID-ROUND-STAFF-PAYMENT): the guest's payment result after staff took it.
  "Paid at your table": "已在桌边付款",
  "Staff took payment for this round at your table. It’s going to the kitchen.":
    "店员已在桌边收了这一轮的款，正在送去厨房。",
  "This phone payment was stopped before it was paid. Nothing was charged.":
    "这笔手机付款在付款前已停止，没有扣款。",
  "This round hasn’t gone to the kitchen yet. Ask staff to take payment at your table.":
    "这一轮还没有送到厨房。请让店员在桌边收款。",
  // Batch 72 review: staff took it at the table and then refunded it (the round was cancelled).
  "Payment refunded": "已退款",
  "Staff took payment for this round at your table and then refunded it.":
    "店员在桌边收了这一轮的款，之后已退款。",
  "Ask staff if you have any questions about this round.": "如对这一轮有疑问，请问店员。",
  "Pay by {time}": "请在 {time} 前付款",
  "About 5 minutes left to pay. After {time} this order is cancelled and you won’t be charged.":
    "付款时间还剩约 5 分钟。{time} 之后订单会取消，不会扣款。",
  "Pay by {time}, or the order is cancelled and you won’t be charged.":
    "请在 {time} 前付款，否则订单会取消，不会扣款。",
  "Time to pay has ended": "付款时间已过",
  "This order is being cancelled; you haven’t been charged.": "订单正在取消，没有扣款。",
  "Finish paying on the phone you ordered with, or ask a staff member for help.":
    "请用下单的手机完成付款，或请店员帮忙。",
  "Couldn’t check your payment. Try again.": "暂时无法确认付款情况，请重试。",
  "Not paid yet — pay by {time}": "未付款，请在 {time} 前付款",
  "Not paid yet. Pay by {time}, or it is cancelled and you won’t be charged.":
    "这单还未付款。请在 {time} 前付款，否则会取消，不会扣款。",
  "This order was cancelled because it wasn’t paid in time. You weren’t charged.":
    "这单因未按时付款已取消，没有扣款。",
  "We’ve stopped keeping your price. Tap Refresh prices: any price that changed is shown before you pay. Your details are kept.":
    "价格保留时间已到。请点“刷新价格”：有改价的菜会在付款前列出。已填信息会保留。",
  "Your price is kept for {left}": "价格为您保留 {left}",
  "Your price is kept for 1 more minute. Continue now, or we’ll check prices again.":
    "价格只再为您保留 1 分钟。请现在继续，否则会重新核价。",
  "New total {total}": "新合计 {total}",
  "I accept the new prices": "我接受新价格",
  "Some dishes changed since you added them.": "有菜在您加入购物车后改动了。",
  "Checkout asks you to confirm these changes before you pay.":
    "结账时会请您先确认这些改动再付款。",
  "I have read these changes": "我已看过这些改动",
  "Tick the box above to place your order.": "请先勾选上面的方框再下单。",
  "Tick the box above to continue to payment.": "请先勾选上面的方框再继续付款。",
  "A dish changed since you added it. Nothing was ordered. Read the changes above, tick the box, then place your order.":
    "有菜在您加入购物车后改动了，这次没有下单。请看上面的改动，勾选方框后再下单。",
  "We couldn’t check whether a dish changed since you added it, so nothing was ordered or charged. Try again, or ask staff.":
    "暂时无法确认菜品在您加入购物车后是否有改动，所以没有下单，也没有扣款。请再试一次，或问店员。",
  "Changed since you added it:": "加入购物车后有改动：",
  "{dish} was renamed since you added it.": "{dish}在您加入购物车后改了名。",
  "{from} is now called {to}.": "{from}现在叫{to}。",
  "{dish} now has another name on the menu: {to}.": "{dish}在菜单上多了一个名称：{to}。",
  "{dish} now has a {language} name: {to}.": "{dish}现在有{language}名称：{to}。",
  "{dish} was renamed on the menu from {from} to {to}.": "{dish}在菜单上的名称从{from}改为{to}。",
  "{dish}: its {language} name changed from {from} to {to}.":
    "{dish}的{language}名称从{from}改为{to}。",
  "The name you see here is the same.": "您看到的名称没有变。",
  Chinese: "中文",
  English: "英文",
  "{dish} allergens changed since you added it. Ask staff before you order.":
    "{dish}的过敏原在您加入购物车后有改动。点单前请先问店员。",
  "{dish} allergens now: {allergens}.": "{dish}现在的过敏原：{allergens}。",
  "A tip can’t be more than the order itself ({subtotal}). Ask staff if you’d like to leave more.":
    "小费不能超过订单金额（{subtotal}）。如想多给，请告诉店员。",
  "Tip {tip} on a {subtotal} order?": "确定给 {subtotal} 的订单付 {tip} 小费吗？",
  "Yes, tip {tip}": "确定，付 {tip} 小费",
  "Change tip": "修改小费",
  "Getting your total…": "正在计算总价…",
  "{dish}: {old} → {new}": "{dish}：{old} → {new}",
  "{dish}: now {new}, was {old}": "{dish}：现价 {new}，原价 {old}",
  "Prices changed since you added these:": "以下菜品在您加入后改了价：",
  "A dish": "一道菜",
  "Checkout asks you to accept the new prices before you pay.": "结账时会请您先确认新价格再付款。",
  "Enter your name": "请填写姓名",
  "Enter an email address, like name@example.com": "请填写邮箱，例如 name@example.com",
  "Tick this to continue": "勾选后才能继续",
  "You earn points on every order you scan to place. Points can be used only when you pay a table’s bill at the end, not on pickup or pay-first tables.":
    "扫码下单都能攒积分；积分只能在餐后结账的桌台账单上使用，自取和先付款的桌台不能用。",
  // WP-2423 sold-out-and-allergen-safety (M154)
  "This dish just sold out.": "这道菜刚刚售罄了。",
  "This dish was just updated. Check the choices again.": "这道菜刚刚更新了，请重新看一下选项。",
  "Sold out today": "今天已售罄",
  "Only {name} is left today": "今天只剩{name}",
  "I have an allergy question": "我想问过敏问题",
  "Last call for alcohol: orders close at 2:00.": "酒水最后点单：2:00 截止。",
  "Last call · until 2:00": "最后点单 · 2:00 截止",
  woks: "炒锅",
  "fryer oil": "炸油",
  "the grill": "烤架",
  utensils: "厨具",
  "prep surfaces": "备菜台面",
  steamers: "蒸笼",
  "Our kitchen uses {uses}, and shares {shares}.": "本店后厨使用{uses}，{shares}共用。",
  "Our kitchen uses {uses}.": "本店后厨使用{uses}。",
  "Our kitchen shares {shares}.": "本店后厨{shares}共用。",
  "Any dish may contain traces.": "任何菜都可能含有微量。",
  "Adds: {allergens}": "加：{allergens}",
  "Someone at your table just started paying for some of these dishes. Check again.":
    "同桌刚刚有人开始付其中几道菜，请再看一下。",
  "Staff split this bill. Pay one of its parts.": "店员已经分好这张账单，请付其中一份。",
  "There is nothing left to pay on this bill.": "这张账单已经没有需要付的金额。",
  "The bill changed after it was split, so the parts are being worked out again. The table now owes {amount}. Ask a staff member to split it again; this page updates by itself.":
    "分单后账单有变，正在重新计算每份金额。这桌现在共需付 {amount}。请找店员重新分单；本页会自动更新。",
  "The bill is being updated. This page updates by itself in a moment.":
    "账单正在更新，本页稍后会自动刷新。",
  "Everything on the bill is paid ({count} payments). Thank you!":
    "账单都已付清（共 {count} 笔），谢谢！",
  "Paying {amount} for the dishes you chose.": "正在为您选的菜付 {amount}。",
  "Paying {amount} for the dishes you chose, tip included.":
    "正在为您选的菜付 {amount}（含小费）。",
  "Tip (for the dishes you pay)": "小费（按您付的菜）",
  "Choose the dishes you pay for": "请选择要付的菜",
  "Your table is paying by dish: {paid} paid so far · {amount} to go.":
    "这桌正在按菜付：已付 {paid} 笔 · 还剩 {amount}。",
  "you paid": "您付的",
  "Which dishes are you paying for?": "这次付哪些菜？",
  "The rest of the table ({count} dishes · {amount})": "付剩下的（{count} 道菜 · {amount}）",
  "The whole table ({count} dishes · {amount})": "付全桌（{count} 道菜 · {amount}）",
  "The rest of the table (1 dish · {amount})": "付剩下的（1 道菜 · {amount}）",
  "The whole table (1 dish · {amount})": "付全桌（1 道菜 · {amount}）",
  "The whole table (1 dish)": "付全桌（1 道菜）",
  // v15 b49 live: says only what is true. Nothing of theirs is left (paid, or being paid), or
  // none of the bill's dishes were added on this phone (its dishes may still be in the cart).
  "Only what I added (nothing of yours is left to pay)": "只付我加的（没有您要付的菜）",
  "Only what I added (you have no dishes on the bill)": "只付我加的（账单上没有您加的菜）",
  // batch 50: their dishes are unpaid but can't be worked out as their own part on this read.
  "Only what I added (can’t be worked out right now — please ask staff)":
    "只付我加的（暂时算不出来，请找店员）",
  "Only what I added ({dishes} · {amount})": "只付我加的（{dishes} · {amount}）",
  "1 dish": "1 道",
  "{count} dishes": "{count} 道",
  "Choose dishes to pay for": "选择要付的菜",
  "you added": "您加的",
  "{count} left": "还剩 {count} 份",
  "One less {dish}": "{dish}少一份",
  "One more {dish}": "{dish}多一份",
  "Amounts include tax.": "金额含税。",
  "Dishes you don’t choose stay for the others at your table. Amounts include tax.":
    "没选的菜留给同桌其他人付。金额含税。",
  "Chosen: {amount}": "已选：{amount}",
  "Round {round} was paid but couldn’t be made, so your payment is being refunded to your original payment method. Ask staff if you have questions.":
    "第 {round} 轮已付款，但做不了，款项正在原路退回。有问题请问店员。",
  "Round {round} from someone at your table was paid but couldn’t be made. Their payment is being refunded.":
    "同桌有人付款的第 {round} 轮做不了，款项正在退回。",
  "Round {round} wasn’t paid, so it wasn’t ordered. Its dishes are back in the cart.":
    "第 {round} 轮没有付款，所以没有下单，菜已放回购物车。",
  "Don’t pay. Put the dishes back": "先不付，把菜放回购物车",
  "The dishes are back in the cart. Nothing was charged.": "菜已放回购物车，没有扣款。",
  "Your payment went through, so this round is paid and goes to the kitchen.":
    "您的付款已成功，这一轮已付款，会送到厨房。",
  "Your payment may still be going through. Wait a minute, then check again.":
    "您的付款可能还在处理中，请稍等一分钟再看。",
  "This table is closed, so the dishes can’t go back to the cart. Ask staff.":
    "这一桌已结束，菜不能放回购物车。请问店员。",
  "This round can’t be stopped now. Ask staff if you need help.":
    "这一轮现在不能取消。需要帮助请问店员。",
  "We couldn’t reach the store. Try again; nothing is done twice.":
    "暂时连不上店里。请再试一次，不会重复操作。",
  // WP-2423 shared-table-checkout (a): pay first, the payer chooses this round's dishes.
  "Someone at your table is paying for their dishes. Yours are kept and come back here when they finish.":
    "同桌有人正在为自己的菜付款。您的菜会保留，付完后回到这里。",
  "Someone at your table is paying for their dishes. Wait until they finish.":
    "同桌有人正在为自己的菜付款，请等他们付完。",
  "Next round": "下一轮",
  "Putting these dishes back in the cart…": "正在把这些菜放回购物车…",
  "These dishes come back to the cart when the payment is done.": "付完后这些菜会回到购物车。",
  "options chosen": "已选规格",
  "There is nothing of yours in the cart to pay for.": "购物车里没有您加的菜。",
  "Someone at your table is paying now. Try again in {seconds} seconds.":
    "同桌有人正在付款，请 {seconds} 秒后再试。",
  "The cart just changed. Check the dishes and choose again.": "购物车刚刚有变化，请看一下再选。",
  "We couldn't reach the store. Try again; nothing was charged.":
    "暂时连不上店里，请再试一次；没有扣款。",
  "The whole table ({count} dishes)": "付全桌（{count} 道菜）",
  "Only what I added ({dishes})": "只付我加的（{dishes}）",
  "{count} in the cart": "购物车里有 {count} 份",
  "Tax shows on the next step.": "含税金额在下一步显示。",
  "Dishes you don't choose stay for the others at your table. Tax shows on the next step.":
    "没选的菜留给同桌其他人付。含税金额在下一步显示。",
  "One moment…": "请稍等…",
  "Continue to pay": "去付款",
  "You're paying for the dishes in this cart": "您正在为购物车里的这些菜付款",
  "The others' dishes wait for the next round.": "其他人的菜留到下一轮。",
  "Back to cart (your choice is cancelled; nothing was charged)": "返回购物车（不付了，没有扣款）",
  "The dishes you chose are kept for {seconds} more seconds.": "您选的菜还保留 {seconds} 秒。",
  "The dishes you chose are no longer kept: the others at your table can take theirs back.":
    "您选的菜已不再保留，同桌其他人可以拿回他们的菜。",
  "Back to cart": "返回购物车",
  "Someone at your table is paying": "同桌有人正在付款",
  "A choice can add allergens not listed here. If you have an allergy, ask staff before ordering.":
    "选项可能会加入这里没列出的过敏原。如果您有过敏，请下单前先问店员。",
  Dishes: "菜品",
  "Nothing to pay": "无需付款",
  "The restaurant took everything off.": "餐厅已全部免单。",
  "The restaurant took everything off: there is nothing to pay.":
    "餐厅已全部免单：没有需要付的钱。",
  // Batch 42 (v15 b41 live): the shared page frame's own words.
  "Skip to main content": "跳到主要内容",
  Primary: "主导航",
  "Something went wrong": "出错了",
  "This page could not be shown. Reload to try again. If you were in the middle of something, check it after reloading before doing it again.":
    "此页面无法显示，请重新加载再试。如果您刚才正在操作，重新加载后请先核对，再决定是否重做。",
  Reload: "重新加载",
  // Batch 42 (v15 b41 live): the other tabs of a table staff haven't opened yet.
  "Back to the waiting page": "回到等候开台页",
  "This table isn’t open yet. You can order once staff open it.":
    "这桌还没开台。店员开台后就可以点单。",
  // Batch 61 (v15 b60 live, customer-round-refund-truth): refunds on a closed or paid bill.
  "Staff closed your table’s bill. The rest is not charged to you. To order anything else, ask staff.":
    "店员已关闭本桌账单。其余不向您收取。如需再点，请找店员。",
  "The rest is not charged to you. To order anything else, ask staff.":
    "其余不向您收取。如需再点，请找店员。",
  "Staff closed your table’s bill. The rest is not charged to you.":
    "店员已关闭本桌账单。其余不向您收取。",
  "Staff closed your table’s bill and refunded part of what was paid; the rest is not charged to you.":
    "店员已关闭本桌账单，并退还了部分已付款项；其余不向您收取。",
  "Your table’s bill is settled": "这桌账单已结清",
  "Staff have since made a refund. To order anything else, ask staff.":
    "之后店员办理了退款。如需再点，请找店员。",
  "Your table’s bill is settled, and staff have since made a refund. To order anything else, ask staff.":
    "这桌账单已结清，之后店员办理了退款。如需再点，请找店员。",
  "The bill is settled ({count} payments). Staff have since made a refund.":
    "账单已结清（共 {count} 笔），之后店员办理了退款。",
  "The bill is settled. Staff have since made a refund.": "账单已结清，之后店员办理了退款。",
  "The bill is settled ({count} parts). Staff have since made a refund.":
    "账单已结清（共 {count} 份），之后店员办理了退款。",
  "Total paid after refunds": "退款后实付",
  "Number of payments": "付款笔数",
  "Your payment": "您的付款",
  // Batch 63 (design review D62B-01/04, Figma 51:223): pay a part or dishes, and what you pay.
  "You paid {amount} · Online by phone": "您已付 {amount} · 手机在线付款",
  "You paid {amount} (tip {tip}) · Online by phone":
    "您已付 {amount}（含小费 {tip}）· 手机在线付款",
  "paid by you": "您已付",
  chosen: "已选",
  "Based on {amount} before tax": "按税前 {amount} 计算",
  "You pay": "您付",
  "Part {number}": "第 {number} 份",
  "Tip {percent}%": "小费 {percent}%",
  "The rest of the table": "本桌剩下的",
  "What you added": "您点的菜",
  "The dishes you chose": "您选的菜",
  "Choose the part you pay": "请选择您付哪一份",
  // Batch 63 (D62B-08): points on every part this phone paid, and its payments together.
  "Join and earn {points} points on what you paid": "加入会员，您付的款可以积 {points} 分",
  "Join and earn {points} points on what you paid (after the refund)":
    "加入会员，您付的款可以积 {points} 分（已扣除退款部分）",
  "Add {points} points for what you paid": "给您付的款加 {points} 分",
  "Add {points} points for what you paid (after the refund)":
    "给您付的款加 {points} 分（已扣除退款部分）",
  "Your payments": "您的付款",
  "Part {number} · {method}": "第 {number} 份 · {method}",
  // Batch 63 (CDI-1): dishes still in the cart when the table started paying.
  "Not sent to the kitchen": "没有送到厨房",
  "Ask staff to add these": "请店员加上这些菜",
  "Ask a staff member to add these dishes.": "请找店员帮您加上这些菜。",
  "{heading}. Some dishes weren’t sent to the kitchen.": "{heading}。有些菜没有送到厨房。",
  "These dishes weren’t ordered, and you aren’t charged for them.":
    "这些菜没有送出，也不会向您收费。",
  "{heading}. Some dishes weren’t sent to the kitchen and aren’t charged.":
    "{heading}。有些菜没有送到厨房，不收费。",
  // Batch 63 (D62B-03): the dine-in receipt's header, as the pickup receipt's.
  "Table {table}": "{table} 桌",
  "Paid {date}": "付款时间 {date}",
  // Batch 75 (v15 b74 live, B74G A): a round staff took at the table goes back the way it was paid.
  "Staff give the cash back to you at your table or at the counter.":
    "店员会在餐桌或柜台把现金退还给您。",
  "Staff refund this on the store's card machine, to the card that paid.":
    "店员会用店内刷卡机退回付款的银行卡。",
  "The cash was given back.": "现金已退还。",
  "The payment was refunded on the store's card machine.": "款项已通过店内刷卡机退回。",
  "Cash not given back yet": "现金尚未退还",
  "Cash given back": "现金已退还",
  "Not refunded yet": "尚未退款",
  "Paid in cash": "现金实付",
  "To refund on the card machine": "待刷卡机退款",
  "Cash to give back": "待退还现金",
});
