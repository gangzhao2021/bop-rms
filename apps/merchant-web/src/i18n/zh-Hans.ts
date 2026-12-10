/**
 * Simplified Chinese wording of every staff-facing English text passed to `t()`.
 * Keys are the English source exactly; `{name}` marks an inserted value (Owner 2026-10-24).
 */
export const zhHans: Readonly<Record<string, string>> = Object.freeze({
  "Copy pickup link": "复制自取链接",
  "The pickup link is copied. Paste it where guests will find it.":
    "自取链接已复制。请粘贴到客人能看到的地方。",
  "The link could not be copied here. Print the pickup poster instead.":
    "这里无法复制链接。请改为打印自取海报。",
  "Sign in to see your stores": "请登录以查看你的门店",
  "Your stores can't be shown right now": "暂时无法显示你的门店",
  "This sign-in can't open your stores. Sign in again; if it keeps happening, ask the store's owner to check your access.":
    "当前登录无法打开您的门店。请重新登录；如果仍然如此，请让店主检查您的权限。",
  "You're offline. Your stores show again when the connection is back.":
    "你已离线。网络恢复后会重新显示你的门店。",
  "Refresh the page. If this keeps happening, tell the store's owner.":
    "请刷新页面。如果一直这样，请告诉店主。",
  "You can switch between your stores here. Only the brand's owner opens or changes stores.":
    "你可以在这里切换门店。只有品牌店主可以开店或修改门店。",
  "Downloaded {fileName}. Open it and print at 100% scale.":
    "已下载{fileName}。打开后按 100% 比例打印。",
  "The poster could not be downloaded. Nothing changed; try again.":
    "海报无法下载。没有任何改动，请重试。",
  "Pickup ordering": "自取点单",
  "Guests order for pickup at this Store from its pickup link or poster (when pickup is on in Store features). Copy the link to share it, or print the poster for the counter or window.":
    "客人可以通过本店的自取链接或海报点自取餐（需在门店功能中开启自取）。复制链接即可分享，或打印海报贴在柜台或橱窗。",
  "Print pickup poster": "打印自取海报",
  "{stableLabel} is added. Create its code, then print it.":
    "已添加 {stableLabel}。请为它生成二维码，然后打印。",
  "The table is now called {stableLabel}. Guests see the new name.":
    "这张餐桌现在叫 {stableLabel}。客人看到的是新名称。",
  "{stableLabel} is retired. Its code no longer works and it takes no new guests.":
    "{stableLabel} 已停用。它的二维码已失效，不再接待新客人。",
  "Another table already has this name. Choose a different name.":
    "已有另一张餐桌使用这个名称。请换一个名称。",
  "Guests are seated at this table. Close their table first, then retire it.":
    "这张餐桌有客人在座。请先为他们结桌，再停用。",
  "Check the name (up to 40 characters) and the number of seats (1 to 100).":
    "请检查名称（最多 40 个字符）和座位数（1 到 100）。",
  "Up to this many in total (empty for no limit)": "一共最多几个（不限就留空）",
  "Guests can take more than one of the same choice": "同一个选项可以点多份",
  "Up to this many of each": "每个选项最多几份",
  "The most of one choice can't be more than the group's limit.":
    "每个选项的上限不能超过这一组的总上限。",
  "Use a limit from 1 to 50 in total, and from 1 to 20 of each.":
    "总上限请填 1 到 50，每个选项的上限请填 1 到 20。",
  "How many {name}": "{name}要几份",
  "whether the kitchen prepares it": "是否经厨房",
  "its kitchen section": "档口",
  "its alcohol mark": "含酒精标记",
  "If the kitchen makes this, untick here.": "如果这项由厨房制作，请在这里取消勾选。",
  "A charge does not go to the kitchen.": "收费项目不进厨房。",
  "No allergens marked.": "没有标记过敏原。",
  "Enter each extra like 0.80, or 0.00 if it is included.":
    "加价请写成 0.80 这样；已包含就写 0.00。",
  "Choice {n} extra ($)": "选项 {n} 加价（元）",
  "Adds what each dish is missing, at this dish's extra. Nothing else on it changes.":
    "只给每道菜加上它缺的选项，加价和这道菜相同。其他内容不变。",
  "Dishes with sizes are changed on the Products page.": "有多个规格的菜品要到商品页修改。",
  "Open products": "打开商品页",
  "The dishes could not be read. Check the connection and try again.":
    "读取不到菜品。请检查网络后重试。",
  "Reading the dishes…": "正在读取菜品…",
  "No other dish can take it.": "没有其他菜品可以使用。",
  "All in this section": "这个分区全部",
  "has it": "已有",
  "Does {choice} contain anything on your allergen list?": "{choice}含有过敏原清单上的成分吗？",
  "{choice} adds nothing: these dishes' allergens do not change.":
    "{choice}不增加过敏原：这些菜品的过敏原不变。",
  "Each dish that declares its allergens gains these and keeps what it has.":
    "已申报过敏原的菜品会加上这些，原有的保留。",
  "Also change this extra on dishes that already have it": "已有这个选项的菜品，也改成这个加价",
  "Also change existing extras": "也修改已有的加价",
  "The dishes chosen already have these extras.": "所选菜品已经是这些加价。",
  "{choice} {from} to {to}": "{choice} {from} 改为 {to}",
  "Allergens come from a recipe, so they will not change: {items}.":
    "这些菜品的过敏原来自配方，不会改动：{items}。",
  "Allergens come from a recipe, so they did not change: {items}.":
    "这些菜品的过敏原来自配方，没有改动：{items}。",
  "Finish this dish first: its name, price and extras are saved before the run.":
    "请先填好这道菜：开始前会先保存它的名称、价格和加价。",
  "The dishes chosen already have it.": "所选菜品都已经有了。",
  "This changes the extra price on {dishes}: {lines}. Guests see it when the menu is listed.":
    "这会修改 {dishes} 的加价：{lines}。菜单上架后客人能看到。",
  "Change these prices": "修改这些价格",
  "Apply to {dishes}": "应用到 {dishes}",
  "Not now": "先不用",
  "Applied to {done} of {total}. Keep this screen on.": "已应用 {done} / {total}。请保持屏幕常亮。",
  "Stopped at {item}. {reason} What was applied stays; try again to carry on.":
    "在{item}停下了。{reason}已应用的保留；重试会接着做。",
  "Applied to {dishes}. Guests see it when the menu is listed.":
    "已应用到 {dishes}。菜单上架后客人能看到。",
  "Still waiting for allergens: {items}.": "还在等申报过敏原：{items}。",
  "Use {group} on other dishes": "把{group}用到其他菜品",
  "{item} saved. Declare its allergens, then list it.": "{item}已保存。请申报过敏原，然后上架。",
  "{marks} could not be set. Open the dish with Edit and set it.":
    "{marks}没有设置成功。请点编辑打开这道菜再设置。",
  "Added {count}.": "已添加 {count} 道。",
  "1 needs allergens.": "1 道需要申报过敏原。",
  "{count} need allergens.": "{count} 道需要申报过敏原。",
  "Copied from {item}: its choices, extras, allergens and kitchen marks. Enter the names and price, then check the allergens.":
    "已从{item}复制规格、加价、过敏原和厨房标记。请填写名称和价格，再核对过敏原。",
  "Same as": "和这道菜一样",
  "Start empty": "从空白开始",
  "Change {group}": "修改{group}",
  "No usual price yet: enter it, or leave 0.00 if it is included.":
    "还没有常用加价：请填写；已包含就保留 0.00。",
  "Use on other dishes": "用到其他菜品",
  "This store keeps stock, so a choice reaches other dishes through its recipe change.":
    "这家门店管理库存，选项要通过选项配方用到其他菜品。",
  "Open option recipes": "打开选项配方",
  "A fee, not food (tea, corkage, sauce bar): no allergens, never goes to the kitchen":
    "收费项目，不是食物（茶位、开瓶费、酱料台）：不申报过敏原，不进厨房",
  "Change allergens": "修改过敏原",
  "Save and add another": "保存并再加一道",
  "Check the allergens to add the next one": "核对过敏原后才能加下一道",
  "The menu could not be read again. What you see may be out of date.":
    "菜单没能重新读取，你看到的可能不是最新的。",
  "The menu could not be read again. Your form is kept; what you saved shows once it can be read.":
    "菜单没能重新读取。你的表单还在；读取成功后会显示已保存的内容。",
  "{choice} is not on any dish yet, and no dish uses its group. Open a dish and tick the group.":
    "{choice}还没有用在任何菜品上，也没有菜品使用它的规格组。请打开一道菜，勾选这个规格组。",
  "1 dish still needs allergens": "还有 1 道菜需要申报过敏原",
  "{count} dishes still need allergens": "还有 {count} 道菜需要申报过敏原",
  "Show them": "查看",
  "Show dishes without allergens": "查看未申报过敏原的菜品",
  "Saved. Tea is added for each guest from the next party size recorded. It does not go to the kitchen.":
    "已保存。从下一次记人数起，按人数加茶位。它不进厨房。",
  "Only items on the listed menu are shown. For a new tea item: add it on the menu as a fee with its price, and list the menu; then choose it here. Don't hide it: guests never see the tea item on their menu, and staff must be able to add it.":
    "这里只显示已上架菜单上的项目。要新建茶位项目：在菜单里把它加成收费项目并填价格，然后上架菜单，再回到这里选择。不要隐藏它：客人的菜单上本来就看不到茶位项目，员工需要能添加它。",
  "The kitchen prepares this item, as set on the menu.": "这项由厨房制作，这是菜单上的设置。",
  "{item} is a dish. It leaves the guest menu, every guest at a pay-later table is charged {price}, and it stops going to the kitchen.":
    "{item}是一道菜。选它之后，它会从客人菜单上消失，后付款餐桌每位客人收 {price}，并且不再进厨房。",
  "Yes, make it the tea": "确定，用它做茶位",
  "{choice} is not on any dish yet.": "{choice}还没有用在任何菜品上。",
  "Add it to dishes": "把它加到菜品",
  "{item} has no allergens answered. Open it and answer each allergen, then list again.":
    "{item}还没有回答过敏原。打开它逐项回答后再上架。",
  "Saved. Tea is added for each guest from the next party size recorded.":
    "已保存。从下一次记人数起，按人数加茶位。",
  "{item} is a dish. It leaves the guest menu, and every guest at a pay-later table is charged {price}. The kitchen still makes it, as set on the menu.":
    "{item}是一道菜。选它之后，它会从客人菜单上消失，后付款餐桌每位客人收 {price}。它仍由厨房制作，这是菜单上的设置。",
  "Goes to the kitchen": "进厨房",
  "No alcohol": "不含酒精",
  "Change kitchen": "修改厨房设置",
  "Change alcohol": "修改含酒精设置",
  "Add descriptions": "添加说明",
  "Add a table": "添加餐桌",
  "Rename {stableLabel}": "重命名 {stableLabel}",
  "Retire {stableLabel}?": "停用 {stableLabel}？",
  "The table leaves service: its code stops working at once and no new guests can be seated there. Its past orders are kept. To use a table again later, add it as a new table.":
    "这张餐桌将停止使用：它的二维码立即失效，不能再安排新客人入座。它过去的订单会保留。以后要再用，请作为新餐桌添加。",
  "Name staff and guests see (for example Table 5 or Patio 2)":
    "员工和客人看到的名称（例如 5 号桌或露台 2）",
  Seats: "座位数",
  "Add table": "添加餐桌",
  "Retire table": "停用餐桌",
  "This Store has no tables yet. Add its tables, then create and print their codes.":
    "本店还没有餐桌。请添加餐桌，然后生成并打印它们的二维码。",
  "Guests are seated here; close their table first.": "这里有客人在座，请先结桌。",
  "This Store has no receipt template in use yet, so nothing was created. In the fees, tax and payment step, choose or create this Store's receipt template and save the setup, then create the configuration again.":
    "这家店还没有在用的小票模板，所以没有创建任何配置。请在“费用、税务和付款”这一步为这家店选择或新建小票模板并保存设置，然后再创建配置。",
  "{item} has no tax rate for one of this menu's order types at {store}, so guests there could not be quoted. Check {store}'s Tax review, or the product's tax class, then list it again.":
    "{item}在{store}的某个用餐方式下没有税率，那里的客人无法报价。请检查{store}的税务审核或商品的税类，然后重新上架。",
  "{item} has no tax rate for one of this menu's order types at one of its Stores. Check that Store's Tax review, or the product's tax class, then list it again.":
    "{item}在本菜单的某家门店的某个用餐方式下没有税率。请检查那家门店的税务审核或商品的税类，然后重新上架。",
  "{item} at {store} uses a recipe for another Store only. Open it under Recipes and use it for the whole Brand, or answer its allergens in this menu.":
    "{item}在{store}用的是只给另一家店的配方。请在“配方”里改为全品牌使用，或在本菜单里回答它的过敏原。",
  "{item} at {store}: the option {value} has no published recipe change for the recipe used there. Set, review and publish it under Option recipes, then list it again.":
    "{item}（{store}）：选项{value}对那里使用的配方没有已发布的配方变化。请在“选项配方”里设置、审核并发布，然后重新上架。",
  "  not split by item": "  未按商品拆分",
  "  of which cash rounding": "  其中现金取整",
  "  of which sales": "  其中销售额",
  "  of which service charges": "  其中服务费",
  "  of which tax": "  其中税",
  "  of which tips": "  其中小费",
  " (Brand)": "（品牌）",
  " (all Stores of the Brand)": "（品牌下所有门店）",
  " (and {others} more paid round{value})": "（另有 {others} 轮已付款）",
  " (at least {minimum} required)": "（至少需要 {minimum} 项）",
  " (at the same time as the step before)": "（与上一步同时进行）",
  " (batch preparation)": "（批量预制）",
  " (card machine)": "（刷卡机）",
  " (content changed since)": "（内容已变更）",
  " (cost unknown)": "（成本未知）",
  " (customers at this Store see the {value} listed above only once offered here).":
    "（只有在本店提供后，本店顾客才会看到上面列出的{value}）。",
  " (declaration since replaced)": "（申报已被替换）",
  " (exp. {expiryDate})": "（到期 {expiryDate}）",
  " (included in price)": "（价格已含）",
  " (lot {lotCode})": "（批号 {lotCode}）",
  " (next day)": "（次日）",
  " (no allergen declaration)": "（没有过敏原申报）",
  " (no longer in use)": "（已不再使用）",
  " (not offered by the Brand now)": "（品牌目前不提供）",
  " (not offered)": "（未提供）",
  " (not selling yet)": "（尚未售卖）",
  " (older)": "（较早的）",
  " (optional)": "（可选）",
  " (required)": "（必填）",
  " (revision {familyRevision})": "（修订版 {familyRevision}）",
  " (so far)": "（截至目前）",
  " (some costs unknown)": "（部分成本未知）",
  " (staff screens last active {storeLastSeenAt})": "（员工屏幕最近在线 {storeLastSeenAt}）",
  " (test payment, no real money)": "（测试付款，非真实资金）",
  " (this Store)": "（本门店）",
  " (this tablet)": "（这台平板）",
  " ({left} min left)": "（还剩 {left} 分钟）",
  " Add the first one below. Store setup fees can then be turned on with it.":
    " 请在下方添加第一个。之后即可用它开启门店设置中的费用。",
  " Charge it on the card machine and record it below; the kitchen starts it once recorded. If it isn't recorded in time, it is cancelled and its items go back to stock.":
    " 请在刷卡机上收款并在下方记录；记录后厨房才开始制作。如未按时记录，会被取消，商品退回库存。",
  " Customers keep seeing the published menu meanwhile.": " 在此期间顾客仍看到已发布的菜单。",
  " Don't prepare it; it will not be charged. If the guest still wants these items, they can order them again.":
    " 不要制作，不会收费。如果顾客仍想要这些商品，可以重新点单。",
  " If the card machine was charged for it, refund that payment on the machine.":
    " 如果刷卡机已为此收款，请在刷卡机上退回这笔付款。",
  " It is locked until {lockedUntil} after too many wrong tries.":
    " 输错次数过多，已锁定至 {lockedUntil}。",
  " It is the Brand default now, so the Brand will have no default until you choose another.":
    " 它目前是品牌默认税类，因此在你选择其他税类之前，品牌将没有默认税类。",
  " Its dishes are listed under Recently finished.": ' 它的菜品列在"最近完成"中。',
  " Publication remains separate.": " 发布仍需另行进行。",
  " Recorded after an outage from a paper order: it may already have been made and handed over.":
    " 停电/断网后根据纸质订单补录：可能已经做好并交付。",
  " Sole operator is off. ": ' "独立经营者"已关闭。',
  " Store setup is back to the published opening hours too.":
    " 门店设置也已恢复为已发布的营业时间。",
  " The Brand Owner adds them.": " 由品牌店主添加。",
  " The Brand allergen list must be approved first.": " 需先批准品牌过敏原清单。",
  " The saved Store setup is back to the published opening hours.":
    " 已保存的门店设置已恢复为已发布的营业时间。",
  " Turn sound on to hear new orders.": " 打开声音可听到新订单提示。",
  " You gave the other review.": " 你给出了另一项审核。",
  " You wrote this version.": " 这个版本由你编写。",
  " and each quantity up to {length}": "，且每份数量最多 {length}",
  " and the checks made again after it": " 以及之后重新进行的核对",
  " and the first reviewer": "以及第一位审核人",
  " and why": " 及原因",
  " at {observedAt}": " 于 {observedAt}",
  " in {currencyCode},": " 以 {currencyCode} 计，",
  " instead of {stableCode}": " （代替 {stableCode}）",
  " of the kitchen steps": " 的厨房步骤",
  " on this page": " （本页）",
  " onward": " 起",
  " other than the person who saved it": " （保存者以外的人）",
  " other than you": " （你以外的人）",
  " plus the items not marked started": "，以及厨房还没标记开始的商品",
  " to {effectiveUntil}": " 至 {effectiveUntil}",
  " until {effectiveUntil}": " 至 {effectiveUntil}",
  " with no end date": " 无结束日期",
  " {rest} min": " {rest} 分钟",
  " · Added round": " · 追加轮次",
  " · Applied": " · 已应用",
  " · {state}": " · {state}",
  " · {count} waiting in To make": " · 待做 {count} 项",
  " · {count} being made": " · 制作中 {count} 项",
  " · Current host": " · 当前主持人",
  " · Default": " · 默认",
  " · Default site": " · 默认地点",
  " · Entered by staff": " · 员工录入",
  " · First round": " · 第一轮",
  " · Guests seated": " · 顾客已入座",
  " · High risk": " · 高风险",
  " · Holds stock": " · 存放库存",
  " · Last checked {observedAt}": " · 最近检查 {observedAt}",
  "{destination} · Order {orderNumber}": "{destination} · {orderNumber} 号单",
  "Brought back from this device: this table's order, not sent yet. Check it with the guests, then send it.":
    "已恢复本设备上这桌还没发送的点单。请和客人核对后再发送。",
  "1 kitchen note isn't kept on the device; add it again.":
    "有 1 条给厨房的备注不会保存在设备上，请重新添加。",
  "{count} kitchen notes aren't kept on the device; add them again.":
    "有 {count} 条给厨房的备注不会保存在设备上，请重新添加。",
  " · Remade {item}×": " · 已重做 {item}×",
  " · Temporarily unavailable": " · 暂不可用",
  " · approved by {approvedBy}": " · 由{approvedBy}批准",
  " · by you": " · 由你",
  " · checked again {completedAt}": " · 于 {completedAt} 重新核对",
  " · in use at this Store": " · 本门店使用中",
  " · paper order": " · 纸质订单",
  " · partly refunded": " · 部分退款",
  " · refund not sent yet": " · 退款未发出",
  "Ask the manager or owner for refunds.": "退款请找店长或店主。",
  "Only a store manager or the owner can close an uncollected order.":
    "只有店长或店主可以把未取的单结束。",
  "The guest is not refunded automatically. To refund, a store manager records it from the order's payments; an owner who runs the store alone turns on Sole operator first.":
    "顾客不会自动收到退款。要退款，由店长在这单的付款里记录；一个人经营的店主先打开“独立经营者”。",
  "New refund requests are made by a store manager, and then you approve them. If you run the store alone, turn on Sole operator in Store setup (it applies to every store of this brand), or give someone the Store Manager role in Staff.":
    "新的退款申请由店长提出，再由你批准。如果你一个人经营，请在“门店设置”里打开“独立经营者”（对本品牌所有门店生效），或在“员工”里给一位员工店长角色。",
  "This order was refunded in full. Close it with Can't make it.":
    "这单已全额退款。请按“做不了”结束。",
  "This order hasn't been accepted. Use Refuse and refund on the order to refund it in full.":
    "这单还没接。请在这单上用“拒单并退款”全额退款。",
  "Nothing was recorded. This order hasn't been accepted yet, so refunding all of it means turning it down: use Can't make it on the order, which refunds the guest in full. If you don't see it there, ask a manager.":
    "没有记录任何内容。这单还没接，全部退款就是拒掉这单：请在这单上用“做不了”，会给顾客全额退款。如果看不到这个按钮，请找店长。",
  "This order was refunded in full. Close it with Refuse and refund.":
    "这单已全额退款。请按“拒单并退款”结束。",
  "This order was refunded in full. Close it with Refund instead.":
    "这单已全额退款。请按“改为退款”结束。",
  "This order was refunded in full. Ask a manager to close it.": "这单已全额退款。请店长结束它。",
  "This order was paid on the card machine. Refund these items from the order's payment under Payments and refunds: refund on the machine, then record the slip.":
    "这单是刷卡机付的。请在“付款与退款”里从这笔付款退这些菜：先在刷卡机上退款，再登记小票。",
  "Cancelled. Earlier refunds cover the whole payment; {value} of them is not sent yet.":
    "已取消。之前的退款已覆盖全部付款，其中 {value} 还没发出。",
  "Cancelled. Earlier refunds cover the whole payment; {value} of them is on its way.":
    "已取消。之前的退款已覆盖全部付款，其中 {value} 正在退回。",
  " · refund sent, waiting on the bank": " · 退款已发出，等银行处理",
  " · refund to make on the card machine": " · 退款待在刷卡机上办理",
  " · refund in progress": " · 退款处理中",
  " · refund on card machine": " · 请在刷卡机上退款",
  " · refund pending": " · 退款处理中",
  " · refunded": " · 已退款",
  " · refunded in full": " · 已全额退款",
  " · refunded on card machine": " · 已在刷卡机上退款",
  " · revision {familyRevision}": " · 修订版 {familyRevision}",
  " · round {round}": " · 第 {round} 轮",
  " · sent {sendCount} times": " · 已发送 {sendCount} 次",
  " · setting change {version}": " · 设置更改 {version}",
  " · shelf life {shelfLifeDays} days": " · 保质期 {shelfLifeDays} 天",
  " · stock moved": " · 库存有变动",
  " · stock was short, count needed": " · 库存不足，需要盘点",
  " · submitted by {submittedBy}": " · 由{submittedBy}提交",
  " · warn {expiryWarningDays} days before expiry": " · 到期前 {expiryWarningDays} 天提醒",
  " · {completedCount} handed over": " · 已交付 {completedCount}",
  " · {length} pending approval": " · {length} 项等待批准",
  " · {readyToServe} ready to serve": " · {readyToServe} 项可上桌",
  " · {refunded} refunded": " · 已退款 {refunded}",
  " · {toRefund} to refund on the card machine": " · 需在刷卡机上退款 {toRefund}",
  " – now": " – 现在",
  " — Brand, all Stores": " — 品牌，所有门店",
  " — required": " — 必填",
  " — this Store": " — 本门店",
  "(cannot be changed later)": "（之后不能更改）",
  "(exp.": "（到期",
  "(it can be printed later), then take the order.": "（可稍后打印），然后再点单。",
  "(min-width: 75rem)": "(min-width: 75rem)",
  "+ {value} {unitCode} {to} per one chosen": "每选一份 + {value} {unitCode} {to}",
  ", already finished — release its ingredients on Orders": "，已完成 — 请在订单页释放其配料",
  ", including any tip": "，包括全部小费",
  ", including {value} of the tip": "，包括小费中的 {value}",
  ", make it with what you have and count the item again afterwards, or cancel it (the guest is refunded).":
    "，用现有的做，之后再清点该品项，或取消（顾客会获得退款）。",
  ", newest first": "，最新的在前",
  ", no end date": "，无结束日期",
  ", then come back and choose Refresh fee classification choices.":
    '，然后回来选择"刷新费用税类选项"。',
  ", when {value}. Renew it before then or the Store cannot take orders.":
    "，在{value}。请在此之前续期，否则门店无法接单。",
  ", {reserved} held for open orders": "，未完成订单占用 {reserved}",
  ". Changes made to products after that appear only in a new version.":
    "。之后对商品所做的更改只会出现在新版本中。",
  ". It can no longer be approved or published. {value}": "。它不能再被批准或发布。{value}",
  ". Nothing was refunded and the request no longer counts toward this order; {value} can see why.":
    "。没有退款，且这项申请不再计入这笔订单；{value}可以看到原因。",
  ". When it was recorded, no order or payment of this store matched it. This record alone does not show whether it has since been refunded.":
    "。记录时，本店没有任何订单或付款与它对应。仅凭这条记录无法看出之后是否已退款。",
  "1 character left": "还剩 1 个字符",
  "1 day": "1 天",
  "1 item": "1 项",
  "1 item hasn't been served yet. Mark it served above. If the guests don't want it, the table hasn't paid and the kitchen hasn't started it, take it off its round in this table's order.":
    "1 项尚未上桌。在上面点“已上”。如果顾客不要了，本桌还没付款，厨房也还没开始做，可在“这桌的订单”里把它从那一轮删掉。",
  "{count} items haven't been served yet. Mark them served above. If the guests don't want a dish, the table hasn't paid and the kitchen hasn't started it, take it off its round in this table's order.":
    "{count} 项尚未上桌。在上面点“已上”。如果顾客不要某道菜，本桌还没付款，厨房也还没开始做，可在“这桌的订单”里把它从那一轮删掉。",
  "Some items haven't been served yet. Mark them served above. If the guests don't want a dish, the table hasn't paid and the kitchen hasn't started it, take it off its round in this table's order.":
    "部分商品尚未上桌。在上面点“已上”。如果顾客不要某道菜，本桌还没付款，厨房也还没开始做，可在“这桌的订单”里把它从那一轮删掉。",
  "Comps and discounts, before tax": "免单/折让（税前）",
  "Points used, before tax": "已用积分（税前）",
  "1 item hasn't been served yet. Mark it served or cancel it on the Orders page.":
    "1 项尚未上桌。在上面点“已上”，或到订单页取消。",
  "1 item is waiting for payment or for the kitchen to accept it. Ask the guest to finish paying on their phone, or cancel the unpaid round below (if the guests left) or on the Orders page.":
    "1 项在等待付款或等待厨房接单。请顾客在手机上完成付款，或在下方（如果顾客已离开）或在订单页取消未付款的轮次。",
  "1 line": "1 行",
  "1 minute": "1 分钟",
  "1 online order was paid while the store was offline. ": "门店离线期间有 1 笔线上订单已付款。",
  "1 online payment was started by a guest but not finished": "有 1 笔线上付款由顾客发起但未完成",
  "1 online refund is still waiting for the card company to confirm and is not counted yet.":
    "1 笔线上退款仍在等待发卡公司确认，尚未计入。",
  "1 open order": "1 笔未完成订单",
  "1 order": "1 笔订单",
  "1 order is waiting to be accepted.": "有 1 笔订单等待接单。",
  "1 order waiting": "1 笔订单等待中",
  "1 payment was recorded after an outage from a paper order; it counts on the day it was paid.":
    "1 笔付款是停电/断网后根据纸质订单补录的；计入实际付款当天。",
  "1 round entered by staff still waits for card-machine payment. Record the payment on the Orders page, or cancel the round there.":
    "员工录入的 1 轮仍在等待刷卡机付款。请在订单页记录付款，或在那里取消这一轮。",
  "1 ticket": "1 张票据",
  "1 ticket from an earlier day has number or table “{search}”":
    '有 1 张较早营业日的票据的单号或桌台为"{search}"',
  "6 digits. Avoid easy PINs like 000000 or 123456.":
    "6 位数字。请避免 000000 或 123456 这类容易被猜到的 PIN。",
  ": {registry} · {value}: {documentReference} · valid through":
    "：{registry} · {value}：{documentReference} · 有效期至",
  "; after that, create it again from the saved setup.": "；之后请从已保存的设置重新创建。",
  "; declared so far: ": "；目前已申报：",
  "A Store currently holds or reserves stock of this item.": "有门店当前持有或预留了此品项的库存。",
  "A Store still holds, reserves or expects stock of this item. Use or adjust that stock before archiving.":
    "有门店仍持有、预留或待到货此品项的库存。归档前请先使用或调整这些库存。",
  "A cancellation is still waiting for a decision. Resolve it on the Orders page.":
    "还有一项取消在等待处理。请在订单页处理。",
  "A change to the order is still waiting for approval or the kitchen. Resolve it on the Orders page.":
    "还有一项订单修改在等待审批或厨房处理。请在订单页处理。",
  "A charge the payment provider took that matches no order is listed in Exceptions as an unmatched charge: review it there and refund it if the guest should not have paid. Otherwise check the day's orders and payments. ":
    '支付方收取但没有对应订单的款项会在"异常"中列为未匹配扣款：请在那里核查，如果顾客不应付款则退款。否则请核对当天的订单和付款。',
  "A choice is required": "必须选择一项",
  "A code changed since this page loaded. The list is refreshed; print again.":
    "此页面加载后有桌台二维码已变更。列表已刷新；请重新打印。",
  "A configuration cannot be created yet: the saved setup still has {value} not set: {setupMissing}. Set {value2}, save the setup draft, then create the configuration.":
    "暂时无法创建配置：已保存的设置中还有{value}未设置：{setupMissing}。请设置{value2}，存为草稿，然后创建配置。",
  "A current merchant session and Store are required.": "需要当前有效的商户登录和门店。",
  "A current merchant session and selected Store are required.":
    "需要当前有效的商户登录并已选择门店。",
  "A dining session can't be started for table": "无法为此桌台开始堂食会话：",
  "A fee that is On may only apply to service modes this Store offers. Check the fees, tax and payment step.":
    "开启的费用只能适用于本店提供的服务方式。请检查“费用、税务和付款”这一步。",
  "A guest at this table is ordering or paying on their phone. Wait a minute, then send again.":
    "这张桌台的一位顾客正在手机上下单或付款。请等一分钟，再重新发送。",
  "A guest's online payment has no result yet. Check again in a few minutes.":
    "有顾客的在线付款尚无结果。请几分钟后再查看。",
  "A kitchen remake used more than stock showed as available. The food was thrown away; only what was in stock was taken off. Count these items and correct the count.":
    "厨房重做用掉的数量多于库存显示的可用数量。食物已丢弃；只扣除了库存中有的部分。请清点这些品项并修正盘点。",
  "A manager can set it up under “Shared tablets & PINs” after signing in.":
    '店长登录后，可以在"共享平板与 PIN"中设置。',
  "A manager marked this sold out until further notice. Ask a manager to bring it back.":
    "店长已将此商品标记为售罄，直至另行通知。请店长恢复供应。",
  "A manager or the owner closes tables when the guests have left":
    "桌台由店长或店主在顾客离开后关闭",
  "A manager or the owner closes the table. Tell them when the guests have left.":
    "桌台由店长或店主关闭。顾客离开后请告知他们。",
  "A manager reset your PIN. Set a new one to use the shared tablets.":
    "店长重置了你的 PIN。请设置新的 PIN 以使用共享平板。",
  "A menu lists what customers can order, by section. Changes are reviewed by someone else before they are published; a published menu is changed through a revision.":
    "菜单按分区列出顾客可以点的商品。更改需由另一人审核后才发布；已发布的菜单通过修订来更改。",
  "A name staff recognise, up to 40 characters.": "员工认得出的名称，最多 40 个字符。",
  "A new price takes effect when another person who may approve prices publishes it.":
    "新价格由另一位有价格审批权限的人发布后生效。",
  "A new version was started from this one; edit it and submit it for review.":
    "已从此版本开始一个新版本；请编辑后提交审核。",
  "A price book holds a price for each size. A published book never changes: to change prices, start a new book (usually a copy of the current one), {value}, then use it at this Store.":
    "价目表为每个规格设定一个价格。已发布的价目表永不更改：要改价，请新建一个价目表（通常复制当前的），{value}，然后在本店使用。",
  "A price is not valid. Enter an amount such as 0.75, or 0 for no charge.":
    "价格无效。请输入例如 0.75 的金额，不收费请输入 0。",
  "A price you set yourself must be published by another person who may approve prices.":
    "你自己设置的价格需由另一位有价格审批权限的人发布。",
  "A recipe changed — save again": "有配方已变更 — 请再次保存",
  "A recipe used in {item} is not published. Publish it under Recipes, then submit again.":
    '{item}中使用的配方尚未发布。请在"配方"中发布，然后重新提交。',
  "A refund is still being made (online, or not yet recorded as refunded on the card machine). Record the card-machine refund on the Orders page, or check again in a few minutes.":
    "还有退款正在进行（在线退款，或尚未在刷卡机上记录退款）。请在订单页记录刷卡机退款，或几分钟后再查看。",
  "A refund of {amount} is recorded and waiting for approval. It is sent once it is approved under Approvals.":
    "一笔 {amount} 的退款已记录，正在等待批准。在“审批”里批准后才会发出。",
  "A refund of {amount} is approved and is being sent. If it is still not sent in a minute, send it from Approvals.":
    "一笔 {amount} 的退款已批准，正在发出。如果一分钟后还没发出，请在“审批”里发送。",
  "A refund of {amount} was asked for and is not sent yet. A manager or the owner sends it from Approvals.":
    "一笔 {amount} 的退款已提交，还没发出。由店长或店主在“审批”里发出。",
  "A refund of {amount} is recorded but not sent yet. Open the payment under Payments and refunds to see where it stands.":
    "一笔 {amount} 的退款已记录，还没发出。请在“付款与退款”里打开这笔付款，查看进展。",
  "Refunded · stop, don't make it": "已退款 · 停止制作",
  "Refunded · stop, don't make it · press Finished to clear it":
    "已退款 · 停止制作 · 按“做好了”清掉这道菜",
  "Refunded by {names}": "退款人：{names}",
  "the owner": "店主",
  "a manager": "店长",
  "a staff member": "店员",
  "Nothing was recorded. This refund needs the owner's approval, so the kitchen isn't told now. Untick Stop making it too to ask for approval; for a dish the kitchen hasn't started, use Cancel items on the order.":
    "没有记录。这笔退款要店主批准，所以现在不通知厨房。取消勾选“不再制作这道菜”再提交审批；厨房还没开始做的菜，请在订单上用“取消商品”。",
  "This refund needs the owner's approval, so the kitchen isn't told now. Untick Stop making it too to ask for approval; for a dish the kitchen hasn't started, use Cancel items on the order.":
    "这笔退款要店主批准，所以现在不通知厨房。取消勾选“不再制作这道菜”再提交审批；厨房还没开始做的菜，请在订单上用“取消商品”。",
  "Nothing was recorded. Part of this order was already handed over, so its dishes can't be stopped. Untick Stop making it too: the guest keeps the food.":
    "没有记录。这单已经交出一部分，菜不能再停。请取消勾选“不再制作这道菜”：顾客保留餐品。",
  "Nothing was recorded. This would refund and stop every dish of the pickup, leaving nothing to collect. If the kitchen hasn't started, use Cancel order on the order; otherwise untick Stop making it too: the guest keeps the food.":
    "没有记录。这样会把这单自取的每道菜都退款并停做，没有东西可取。厨房还没开始的话，请在订单上用“取消订单”；否则取消勾选“不再制作这道菜”：顾客保留餐品。",
  "Nothing was recorded. The kitchen just started one of these dishes. Look again and choose.":
    "没有记录。厨房刚开始做其中一道菜。请重新看一下再选。",
  "Nothing was recorded. A manager sends this refund, so the kitchen isn't told now. Untick Stop making it too to record the request; for a dish the kitchen hasn't started, use Cancel items on the order, or ask a manager.":
    "没有记录。这笔退款由经理发出，所以现在不通知厨房。取消勾选“不再制作这道菜”再记录申请；厨房还没开始做的菜，请在订单上用“取消商品”，或请经理处理。",
  "Nothing was recorded. Cash goes back in 5-cent steps, so a refund under 3 cents can't be handed back in cash.":
    "没有记录。现金按 5 分退还，不足 3 分的退款无法用现金退还。",
  "Nothing was recorded. This dish's stock can't be returned on its own, so it can't be stopped with the refund. Untick Stop making it too: the refund is recorded and the guest keeps the food. To take the dish off the order instead, use Cancel items.":
    "没有记录。这道菜的库存不能单独退回，所以不能随退款停做。请取消勾选“不再制作这道菜”：退款照常记录，顾客保留餐品。要把这道菜从订单上去掉，请用“取消商品”。",
  "A manager sends this refund, so the kitchen isn't told now. To stop making a dish the kitchen hasn't started, use Cancel items on the order, or ask a manager.":
    "这笔退款由经理发出，所以现在不通知厨房。要停做厨房还没开始的菜，请在订单上用“取消商品”，或请经理处理。",
  "The kitchen and the counter already left this refund's dishes out, so it can't be declined. Send it from Approvals.":
    "厨房和柜台已经按这笔退款把菜去掉了，所以不能拒绝。请在“审批”里发出。",

  "Stop making it too": "不再制作这道菜",
  "Record money taken back after a refund made by mistake": "记录多退后收回的钱",
  "Refunded too much": "退多了",
  "The wrong item was refunded": "退错了菜",
  "Cash, {amount} given back from the drawer": "现金，从钱箱退还 {amount}",
  "Enter the amount taken back, for example 5.00.": "请输入收回的金额，例如 5.00。",
  "That is more than was refunded on this order ({amount}).":
    "这超过了这单已退的金额（{amount}）。",
  "Enter the card machine slip's reference.": "请输入刷卡机小票上的参考号。",
  "Confirm that this adds a record and the refund stays as it was.":
    "请确认：这会新增一条记录，原来的退款不变。",
  "Recorded: {amount} taken back.": "已记录：收回 {amount}。",
  "That is more than was refunded on this order. Nothing was recorded.":
    "这超过了这单已退的金额。没有记录。",
  "Only a store manager or the owner records money taken back.": "只有店长或店主可以记录收回的钱。",
  "Couldn't confirm it was recorded. Press Record again: it is never recorded twice.":
    "没能确认是否已记录。请再按一次记录：不会重复记录。",
  "Money taken back +{amount} · {method} · {name}": "已收回 +{amount} · {method} · {name}",
  "Take money back": "收回多退的钱",
  "If too much was refunded and the guest gives it back, record it here.":
    "如果退多了、顾客把钱还回来，在这里记录。",
  "How it was taken back": "怎么收回的",
  "Amount (up to {amount})": "金额（最多 {amount}）",
  "Cash handed back (up to {amount})": "还回的现金（最多 {amount}）",
  "Paid in cash: the guest hands back cash, in whole nickels.":
    "这单用现金付款：顾客还回现金，按 5 分取整。",
  "Cash comes back in whole nickels, for example 3.65.": "现金按 5 分取整，例如 3.65。",
  "This order was paid in cash, so money taken back is cash only. Nothing was recorded.":
    "这单用现金付款，收回的钱只能是现金。没有记录。",
  "Cash comes back in whole nickels, for example 3.65. Nothing was recorded.":
    "现金按 5 分取整，例如 3.65。没有记录。",
  "Money taken back could not be loaded just now. Refresh the page to try again.":
    "已收回的多退款暂时读不到，请刷新本页再试。",
  "That is more than the {amount} given back in cash.": "这超过了已退还的现金 {amount}。",
  "Card machine slip reference": "刷卡机小票参考号",
  "This adds a record. The refund stays as it was.": "这会新增一条记录，原来的退款不变。",
  "Record money taken back": "记录收回的钱",
  "Once recorded, it can't be changed. If too much was given back, use Take money back on the order's payment.":
    "记录后不能更改。如果退多了，请在这单的付款页面用“收回多退的钱”。",
  "Money taken back": "已收回的多退款",
  "Taken back": "已收回",
  "{count} times": "{count} 次",
  "Recorded by {name}: {amount}": "{name}记录：{amount}",
  "someone no longer on staff": "已离职员工",
  "Refunded too much by mistake and given back by the guest. The refunds above stay as they were.":
    "误多退、客人退回的钱。上面的退款保持不变。",
  "Refunded too much by mistake and given back by the guest. The refunds above stay as they were; the cash is in Net cash and the card-machine charge in Card machine net.":
    "误多退、客人退回的钱。上面的退款保持不变；现金已计入“现金净额”，刷卡机收回已计入“刷卡机净额”。",
  "In cash {cash} · charged on the card machine {cardMachine}":
    "现金 {cash} · 刷卡机收回 {cardMachine}",
  "Charged back on card machine": "刷卡机收回",
  "Cash taken back": "收回的现金",
  "Money taken back after a refund made by mistake": "误退后收回的钱",
  Note: "备注",
  "Open the payment": "打开这笔付款",
  "Asked by {name}, waiting for you to send": "{name}提交，等你发送",
  "Asked by {name}, waiting for a manager or the owner to send": "{name}提交，等店长或店主发送",
  "Recorded, not sent yet. The guest has not been refunded.":
    "已记录，还没发出。顾客还没收到退款。",
  "Paid on the store's card machine: refund it on the machine, then record it on the payment page.":
    "这笔是在门店刷卡机上付的：请在刷卡机上退款，再到付款页面登记。",
  "Refunds not sent yet": "还没发出的退款",
  "{count} asked by staff, waiting for you to send": "{count} 笔员工提交的退款，等你发送",
  "Request recorded for {total}. Nothing is refunded yet: a manager or the owner sends it from Approvals.":
    "已记录 {total} 的退款申请。还没有退款：由店长或店主在“审批”里发出。",
  "A manager or the owner sends it.": "由店长或店主发出。",
  "Money taken back {amount} · {method}": "收回 {amount} · {method}",
  "The refund stays as it was.": "退款保持不变。",
  "Cash taken back after a refund made by mistake": "误退后收回的现金",
  "Money taken back after refunds made by mistake": "误退后收回的钱",
  "Counted in the cash and the card-machine batch": "已计入现金和刷卡机批次",
  "The kitchen's progress couldn't be read. Check with the kitchen; unticked, the guest keeps the food.":
    "读不到厨房进度。请先问厨房；不勾选时，菜照常给客人。",
  "This was already recorded with other details, shown in the list. Nothing more was recorded. Check the list before recording again.":
    "这次已按另一组内容记录过，见列表。没有再记录。再次记录前请先核对列表。",
  "Asked by staff, not sent yet. Send it here or from Approvals.":
    "员工已申请，还没发出。可在这里发出，或在“审批”里发出。",
  "Not sent yet. A manager or the owner sends it from Approvals.":
    "还没发出。由店长或店主在“审批”里发出。",
  "Not sent yet. A manager or the owner sends it.": "还没发出。由店长或店主发出。",
  "Not refunded yet. A manager or the owner refunds {amount} on the card machine and records it.":
    "还没退款。由店长或店主在刷卡机上退款 {amount}，再在这里记录。",
  "Not given back yet. A manager or the owner gives back {amount} in cash and records it.":
    "还没退还。由店长或店主从钱箱退还现金 {amount}，再在这里记录。",
  "The kitchen and the counter leave it out.": "厨房不做，柜台也不交付。",
  "Already being made: the guest keeps the food.": "已经在做了：顾客保留餐品。",
  "The guest keeps the food.": "顾客保留餐品。",
  "{count} not made, refunded": "已退款不做 {count} 份",
  "{count} refunded, not in the bag": "已退 {count} 份，不用装",
  "{count} refunded · don't make it · make {left}": "已退 {count} 份 · 不用做 · 做 {left} 份",
  "A refund of {amount} is recorded but not sent yet. A manager or the owner sends it.":
    "一笔 {amount} 的退款已记录，还没发出。由店长或店主发出。",
  "A refund of {amount} is recorded but not sent yet. Open the payment under Payments and refunds to send it.":
    "一笔 {amount} 的退款已记录，还没发出。请在“付款与退款”里打开这笔付款去发送。",
  "A refund of {amount} is still to be made on the card machine. Refund it on the machine, then record the slip under Payments and refunds.":
    "一笔 {amount} 的退款还要在刷卡机上办理。请先在刷卡机上退款，再到“付款与退款”里登记小票。",
  "A refund of {amount} was sent and is waiting on the card company.":
    "一笔 {amount} 的退款已发出，正在等发卡银行处理。",
  "A refund on this order needs to be reconciled first. Check it on the Exceptions page.":
    "这笔订单的一笔退款需要先对账。请在异常页查看。",
  "A retired classification can’t be used again or brought back. Products and Store fees that use it must be moved to another classification before they are next published; menus and Store settings already published keep working.{value}":
    "停用的税类不能再次使用或恢复。使用它的商品和门店费用在下次发布前必须改用其他税类；已发布的菜单和门店设置继续有效。{value}",
  "A reviewer cannot be the author, and one person cannot give both reviews.":
    "审核人不能是作者，同一人也不能同时给出两项审核。",
  "A round": "一轮",
  "A round changed while closing out (for example the kitchen started it). The list above is up to date; check it and try again.":
    "结束时有一轮已变更（例如厨房已开始制作）。上面的列表是最新的；请核对后重试。",
  "A saved setup draft does not change the live Store. Create a configuration from it, have it approved, then publish it.":
    "已保存的设置草稿不会更改当前门店。请据此创建配置，经批准后发布。",
  "A service charge or delivery fee that is On needs a tax classification, and every fee that is On needs at least one order type before saving. Tips customers choose to give go to staff and are generally not subject to GST/HST, so a tip needs no tax classification (a service charge every customer must pay is taxed). The classification is the Brand’s own choice; it has not been checked by a tax professional.":
    "开启的服务费或配送费需要税类，且每项开启的费用在保存前至少需要一种订单类型。顾客自愿给的小费归员工所有，一般不征 GST/HST，因此小费不需要税类（每位顾客都必须支付的服务费要征税）。税类由品牌自行选择，未经税务专业人士核对。",
  "A setup without a receipt template can be saved, but it cannot be published.":
    "没有收据模板的设置可以保存，但不能发布。",
  "A sign-in lasts at most 12 hours, so this one ends at {at} (in {at2}). Finish what you’re doing; staying active does not extend it.":
    "每次登录最长 12 小时，因此这次登录会在 {at}（{at2}后）结束。请完成手头的工作；保持操作不会延长登录时间。",
  "A sign-in lasts at most 12 hours. Sign in again to keep working.":
    "每次登录最长 12 小时。请重新登录以继续工作。",
  "A size no longer listed": "已不在列表中的规格",
  "A size of this product has no published recipe. Publish and bind its recipe under Recipes first.":
    '此商品的某个规格没有已发布的配方。请先在"配方"中发布并绑定其配方。',
  "A size that has started selling cannot be removed: orders, prices and recipes refer to it.":
    "已开始售卖的规格不能删除：订单、价格和配方都引用了它。",
  "A size's recipe already uses the new ingredient. Choose “Add” to use more of it.":
    '某个规格的配方已在使用新配料。请选择"添加"以使用更多。',
  "A size's recipe does not use the ingredient to replace or remove.":
    "某个规格的配方没有使用要替换或移除的配料。",
  "About {value} before tax and tip. The final total comes when you send the order.":
    "约 {value}，未含税和小费。发送后显示最终合计。",
  "Start cooking": "开始做",
  "Remake: {dish}": "重做：{dish}",
  "In a combo with no section yet: {dishes}. They show only on a screen set to No section. Give each its section on the menu.":
    "这些套餐里的菜还没有档口：{dishes}。它们只显示在选了“未分档口”的屏幕上。请在菜单上给每道菜选档口。",
  "A combo's dishes go to their own sections.": "套餐里的每道菜去各自的档口。",
  "The kitchen got this {minutes} min ago and may already be making it. Ask them first.":
    "厨房收到已 {minutes} 分钟，可能已经在做了，先问一声厨房。",
  "All finished": "全部做好了",
  "Can't receive new orders — offline since {time}": "收不到新单 · {time} 起断网",
  "Can't receive new orders — connection lost since {time}": "收不到新单 · {time} 起连不上",
  "Can't receive new orders — our system has a problem since {time}":
    "收不到新单 · {time} 起系统出问题",
  "Ask the counter for paper tickets; keep cooking what you have; check the Wi-Fi.":
    "请前台改用纸单；手上的单照做；检查 Wi-Fi。",
  "Round finished": "这一轮做好了",
  "Round {round} finished": "第 {round} 轮做好了",
  "Round {round}": "第 {round} 轮",
  "Round {round} · added {ago}": "第 {round} 轮 · 加菜 · {ago}",
  "Round {round} · finished": "第 {round} 轮 · 已做好",
  "To make": "待做",
  "New order: {list}": "新订单：{list}",
  "{count} new orders: {list}": "有 {count} 个新订单：{list}",
  "Marked done": "已做好",
  "Moved. Tap again.": "刚移动，请再点",
  "Marked started": "已开始",
  "Not recorded yet": "还没记上",
  "Never mind": "不用了",
  "{orderLabel} · {displayName} is not recorded yet. The board lost touch; tap Try again on its ticket.":
    "{orderLabel} · {displayName}还没记上：网络断了，请在这张单上点重试。",
  "{displayName} is not recorded yet. The board lost touch; tap Try again on its ticket.":
    "{displayName}还没记上：网络断了，请在这张单上点重试。",
  "{orderLabel} · {displayName} started.": "{orderLabel} · {displayName}开始做了",
  "{orderLabel} · {displayName} done.": "{orderLabel} · {displayName}做好了",
  "{orderLabel} · {displayName} ready.": "{orderLabel} · {displayName}可以上了",
  "{displayName} was cancelled, so nothing was recorded for it.":
    "{displayName}已取消，没有记录这一步。",
  "{displayName}: its ticket was closed, so nothing was recorded.":
    "{displayName}：这张单已关闭，没有记录这一步。",
  "{displayName} is on hold, so nothing was recorded for it.":
    "{displayName}暂缓中，没有记录这一步。",
  "{displayName} needs its allergens checked before cooking. Nothing was recorded.":
    "{displayName}要先核对过敏原再做，没有记录这一步。",
  "{displayName}: the order changed, so nothing was recorded. Check with the server.":
    "{displayName}：订单变了，没有记录这一步。请和服务员核对。",
  "{displayName} is no longer on this ticket. Nothing was recorded.":
    "{displayName}已不在这张单上，没有记录这一步。",
  "{displayName} was not recorded. Tap it again.": "{displayName}没记上，请再点一次。",
  "Cancelled · don't make it": "已取消 · 别做了",
  "Combo: {comboName} · last dish of it": "套餐：{comboName} · 这道做好就齐了",
  "Combo: {comboName} · also {dishes}": "套餐：{comboName} · 还差{dishes}",
  "Combo: {comboName} · {count} more dishes": "套餐：{comboName} · 还差 {count} 道",
  "{count} more": "还有 {count} 条",
  "Taken by the kitchen": "厨房已接手",
  "More orders are waiting. They show as you finish these.": "还有订单在等，做完这些就会显示。",
  "{count} more orders are waiting. They show as you finish these.":
    "还有 {count} 张单在等，做完这些就会显示。",
  "Remake: {displayName}, {orderLabel}": "重做：{displayName}，{orderLabel}",
  "Start all": "全部开始做",
  Finished: "做好了",
  "Mark {displayName} finished": "{displayName}做好了",
  "All served": "全部上了",
  "{text} · {count} ready to serve": "{text} · {count} 道可上",
  "{count} ready to serve": "{count} 道可上",
  "We could not confirm it was recorded. Tap it again: the same request is sent, so nothing is served twice.":
    "没能确认是否已记下。请再点一次：会发送同一个请求，不会重复记为已上。",
  "Nothing was marked served. Your access may have changed.": "没有记为已上。你的权限可能已变更。",
  "Nothing was marked served. This table has changed; check it and try again.":
    "没有记为已上。这桌的情况有变化，请看一下再试。",
  "Serving progress could not be read. It is read again with the order.":
    "暂时读不到上菜进度，会随订单一起重新读取。",
  " · {served} of {ordered} served": " · 已上 {served}/{ordered}",
  "Remaking — don't serve it until the kitchen marks the remake done.":
    "重做中——等厨房做好后再上。",
  "Mark {quantity} × {displayName} served": "{quantity} × {displayName}已上",
  "Served {served}/{ordered}": "已上 {served}/{ordered}",
  "Serve the {count} ready": "这 {count} 道都上了",
  "Mark served": "已上",
  "Reading the table's order…": "正在读取这桌的订单…",
  "The table's order could not be read. It is read again with the table.":
    "读不到这桌的订单，会随桌台一起重新读取。",
  "This table's order": "这桌的订单",
  "Someone changed it meanwhile. This is the current choice; choose again if needed.":
    "其间有人改过了。这是现在的设置，需要的话请重新选择。",
  "Saved. Tables opened from now on use it; tables already open keep theirs.":
    "已保存。之后新开的桌按这个方式；已经开着的桌不变。",
  "Dine-in payment": "堂食付款",
  "The dine-in payment setting could not be read. Refresh to retry.":
    "读不到堂食付款设置，请刷新重试。",
  "When dine-in guests pay": "堂食客人什么时候付款",
  "Pay at the end": "先点后付",
  "Guests order rounds that go straight to the kitchen. Staff take one payment for the whole table at the end, on the card machine or in cash.":
    "客人每一轮点的菜直接送到厨房。最后由店员为整桌收一次款，用刷卡机或现金。",
  "Pay before each round": "先付后做",
  "Each round is paid before it goes to the kitchen.": "每一轮先付款，再送到厨房。",
  "A change applies to tables opened after it; tables already open keep theirs.":
    "改动只对之后新开的桌生效，已经开着的桌不变。",
  Accept: "接受",
  "Accept ": "接单 ",
  "Recorded at {value}. Refresh phones to see which phone sends the cart.":
    "已于 {value} 记录。刷新手机即可看到现在由哪部手机发送购物车。",
  "Who can send the table's cart": "谁可以发送本桌购物车",
  "One phone sends the table's shared cart to the kitchen. You can let another phone send it.":
    "本桌共享购物车由一部手机发送到厨房。可以改由另一部手机发送。",
  "Refresh phones": "刷新手机",
  "Phone {value} · Joined {value2}{value3}": "手机 {value} · {value2} 加入{value3}",
  " · Sends the cart": " · 发送购物车",
  "Phone that sends the cart": "发送购物车的手机",
  "Choose a phone": "选择手机",
  "Phone {value} · Joined {value2}": "手机 {value} · {value2} 加入",
  "I checked with the guest holding this phone": "我已和拿这部手机的客人确认",
  "Let this phone send the cart": "改由这部手机发送购物车",
  "No tables yet.": "还没有桌台。",
  "Add your first table": "添加第一张桌台",
  "Ask the owner to add tables.": "请让店主添加桌台。",
  "No waste recorded yet.": "还没有报损记录。",
  "Nothing is waiting for review.": "没有等待复核的记录。",
  "The bill is being paid, so {item} can't change now.": "正在结账，{item}现在不能改。",
  "This table has paid, so {item} on the bill stays at {charged}. If a guest should get money back, a manager refunds it on the order.":
    "这桌已经付款，账单上的{item}仍按 {charged} 位收。如需给客人退钱，请经理在订单上退款。",
  "This table has paid, so {item} on the bill stays at {charged} and the extra guests' {item} isn't charged. To charge it, take a new order for it.":
    "这桌已经付款，账单上的{item}仍按 {charged} 位收，多出的客人的{item}没有收。要收，请为它另开新单。",
  "This table was recorded as left without paying, so {item} on the bill stays at {charged}. Nothing is charged or refunded for the change.":
    "这桌已记为客人未付离开，账单上的{item}仍按 {charged} 位记。改人数不会收费，也不会退款。",
  "This table's bill is settled, so {item} on the bill stays at {charged}.":
    "这桌的账单已结清，账单上的{item}仍按 {charged} 位记。",
  "{item} is already served for {count} guests. To charge fewer, comp the extra.":
    "已为 {count} 位上了{item}。要少收，请把多出的免单。",
  "Someone else changed the guest count. Check it again.": "别人刚改了人数，请再看一下。",
  "{item} was taken off but could not be added back: {charged} charged, {expected} wanted. Try again.":
    "{item}已撤下，但没能加回：现收 {charged} 份，应收 {expected} 份。请再试一次。",
  "Seated, nothing ordered": "已入座，还没点菜",
  "Cancelled, nothing to collect": "已取消，无需收款",
  "Comped by a manager, nothing to collect": "经理已免单，无需收款",
  "Round waiting for payment": "有一轮在等付款",
  "Phone payment stopped. Take the payment here.": "已停止手机付款。请在这里收款。",
  "Already served on another screen, or the dish changed. Updated, check it again.":
    "已在另一台屏上上菜，或这道菜有变化。已刷新，请再看一下。",
  "Accept a Kitchen work item": "接受厨房工作项",
  "Accept a submitted order batch": "接受已提交的订单批次",
  "Accept or refund it by {decideBy}; otherwise it is refunded automatically.":
    "请在 {decideBy} 前接单或退款，否则会自动退款。",
  "Accept the record, or void it if the waste did not happen (the quantity returns to stock).":
    "接受这条记录，或在报损并未发生时作废它（数量会退回库存）。",
  "Accept within {minutes} min": "请在 {minutes} 分钟内接单",
  "Acceptance could not be confirmed. Retry the same request to recover its result.":
    "接单未能确认。请重试同一请求以取得结果。",
  "Acceptance was not confirmed. Refresh orders to check the current state and permissions.":
    "接单未确认。请刷新订单，检查当前状态和权限。",
  "Acceptance window ended · refund pending": "接单时限已过 · 退款处理中",
  "Acceptance: {value}": "接单：{value}",
  Accepted: "已接单",
  "Accepted (": "验收（",
  "Accepted value": "验收值",
  "Accepting ": "正在接单 ",
  "Access stored media": "访问已存储的媒体",
  "Accessible digital receipt, using the standard receipt fields.":
    "无障碍电子收据，使用标准收据字段。",
  "Accessible receipt layout": "无障碍收据版式",
  Acknowledge: "确认",
  "Acknowledge payment difference": "确认付款差异",
  Acknowledged: "已确认",
  "Action failed": "操作失败",
  "Action not confirmed": "操作未能确认",
  "Action result unknown": "操作结果未知",
  "Action was not accepted. Check your access and review the follow-up again before trying again.":
    "操作未被接受。重试前请检查你的权限并重新查看跟进情况。",
  Actions: "操作",
  Activate: "启用",
  "Activate a published feature control": "启用已发布的功能控制",
  "Activate an Inventory Item": "启用库存品项",
  "Activate an approved Store role version": "启用已批准的门店角色版本",
  "Activate stock-tracked inventory items (mass, volume or count) first.":
    "请先启用需跟踪库存的库存品项（重量、体积或个数）。",
  "Activate stock-tracked inventory items and set up stock locations first.":
    "请先启用需跟踪库存的库存品项并设置库位。",
  Active: "有效",
  "Active pauses": "生效中的暂停",
  "Active work": "进行中的工作",
  Add: "添加",
  "Add a classification": "添加税类",
  "Add a location": "添加库位",
  "Add an amount of an ingredient per one chosen": "每选一份添加一定数量的配料",
  "Add classification": "添加税类",
  "Add dated exception": "添加特定日期例外",
  "Add exception interval": "添加例外时段",
  "Add ingredient": "添加配料",
  "Add interval": "添加时段",
  "Add item": "添加商品",
  "Add items from the menu.": "从菜单中添加商品。",
  "Add line": "添加一行",
  "Add location": "添加库位",
  "Add option": "添加选项",
  "Add option set": "添加选项组",
  "Add option sets to products on the product page first.": "请先在商品页为商品添加选项组。",
  "Add photo": "添加照片",
  "Add section": "添加分区",
  "Add size": "添加规格",
  "Add step": "添加步骤",
  "Add to order": "加入订单",
  "Add your name": "添加你的名字",
  "Add your privacy notice link before going live. Checkout and receipts show none.":
    "上线前请添加你的隐私声明链接。结账页和收据目前不显示任何链接。",
  "Add {name}": "添加{name}",
  "Add, rename and retire the Brand's tax classifications": "添加、重命名和停用品牌的税类",
  "Added {label}.": "已添加{label}。",
  "Additional check of {businessDate}": "{businessDate} 的补充核对",
  "Additional detail": "补充说明",
  Address: "地址",
  "Address and timezone": "地址和时区",
  "Address line 1": "地址第 1 行",
  "Address line 2 (optional)": "地址第 2 行（可选）",
  "Address line 3 (optional)": "地址第 3 行（可选）",
  "Address, contact details and payment settings: the ones the Store runs with today were set when it was installed and cannot be carried over. Enter them in step 2 (address), step 7 (contact) and step 5 (payment), save each, choose “Use saved”, then save the setup draft. They can be the same as the name and contact customers see in Store details.":
    '地址、联系方式和付款设置：门店目前使用的是安装时设置的，无法沿用。请在第 2 步（地址）、第 7 步（联系方式）和第 5 步（付款）中填写，分别保存，选择"使用已保存的"，然后存为草稿。它们可以与「门店资料」里顾客看到的名称和联系方式相同。',
  "Adjust or void a posted goods receipt": "调整或作废已过账的收货单",
  "After you verify, choose Recover original payment save. If it shows the save did not go through, save again — your choices are kept.":
    '验证后，请选择"恢复原来的付款保存"。如果显示保存未成功，请再次保存 — 你的选择会保留。',
  Alberta: "艾伯塔省",
  "Alerts appear only on this screen: no email or phone alerts are set up yet.":
    "提醒只显示在此屏幕：尚未设置邮件或电话提醒。",
  All: "全部",
  "All Store permissions, including staff, roles, finance and refund approval":
    "门店全部权限，包括员工、角色、财务和退款批准",
  "All areas": "所有区域",
  "All channels": "所有渠道",
  "All counts": "全部盘点",
  "All kitchen work": "全部厨房工作",
  "All of {subject} is done.": "{subject}已全部完成。",
  "All orders": "所有订单",
  "All recipes": "全部配方",
  "All services": "所有服务",
  "All states": "所有状态",
  "All stations": "所有工位",
  "All statuses": "所有状态",
  "All stores in the brand": "品牌下所有门店",
  "All tables": "所有桌台",
  "All types": "所有类型",
  "All work": "全部工作",
  "All {served} marked served.": "{served}全部已标记上桌。",
  Allergen: "过敏原",
  "Allergen acknowledged": "已确认过敏原",
  "Allergen checked": "已核对过敏原",
  "Allergen list": "过敏原清单",
  "Allergen list approved.": "过敏原清单已批准。",
  "Allergen list changed — declare again": "过敏原清单已变更 — 请重新申报",
  "Allergen list recorded. Someone else holding allergen list approval approves it.":
    "过敏原清单已记录，需由另一位有过敏原清单审批权限的人批准。",
  "Allergen present": "含过敏原",
  "Allergen review required": "需要核对过敏原",
  "Allergen status unavailable": "过敏原状态不可用",
  "Allergen {reference}": "过敏原 {reference}",
  Allergens: "过敏原",
  "Allergens (this version)": "过敏原（此版本）",
  "Allergens are unavailable": "过敏原信息暂不可用",
  "Allergens from ingredients:": "来自配料的过敏原：",
  "Allergens not on file. Ask the manager before serving anyone with an allergy.":
    "没有过敏原记录。客人有过敏时，先问经理再上菜。",
  "Allergens · Ingredient": "过敏原 · 配料",
  "Allergens: {value}": "过敏原：{value}",
  "Allow with a warning": "允许并提醒",
  "Allowed payment channels": "允许的付款渠道",
  "Already accepted by someone else. It is in the kitchen.": "已被他人接单，已在厨房。",
  "Already configured": "已配置",
  "Already configured.": "已配置。",
  "Already served or handed over": "已上桌或已交付",
  "Ambient (dry storage)": "常温（干货）",
  "Amend an order under policy": "按政策修改订单",
  "Amount differs": "金额不一致",
  "Amount not known yet": "金额暂未知",
  "Amount per one chosen ({unitCode})": "每选一份的数量（{unitCode}）",
  "Amount refunded": "退款金额",
  "Amount unavailable": "金额不可用",
  "An exception with no intervals is closed for that date.": "没有时段的例外表示当天停业。",
  "An Owner will review and approve this change; you’ll see it here once it is published.":
    "店主会审核并批准此更改；发布后你会在这里看到。",
  "An earlier payment save must be recovered before another save.":
    "再次保存前，需先恢复之前的付款保存。",
  "An earlier save has not been cleared. A new save is blocked.":
    "之前的保存尚未清除。已阻止新的保存。",
  "An earlier save must be recovered before another save.": "再次保存前，需先恢复之前的保存。",
  "An earlier save needs recovery. Your new changes stay locked until its result is known.":
    "之前的保存需要恢复。在其结果明确之前，你的新更改保持锁定。",
  "An earlier receipt draft save must be recovered before another save or template selection.":
    "再次保存或选择模板前，需先恢复之前的收据草稿保存。",
  "An earlier {value} request was not confirmed. Recover it before making another change; the saved setup is kept.":
    "之前的{value}请求未确认。再做其他更改前请先恢复它；已保存的设置会保留。",
  create: "创建",
  check: "检查",
  "send for approval": "提交",
  approve: "批准",
  publish: "发布",
  "Online ordering starts again at {time} (in {minutes} min).":
    "线上点单将于 {time} 恢复（还有 {minutes} 分钟）。",
  "Pause 15 more min": "再暂停 15 分钟",
  "Orders could not be read, so paid pickup orders waiting for Accept aren't known. Check Orders.":
    "订单读不到，所以不知道是否还有已付款待接单的自取单。请查看订单页。",
  "1 paid pickup order is waiting for Accept (refunded automatically at {time}). Accept or cancel it in Orders first.":
    "还有 1 单已付款的自取单待接单（{time} 自动退款）。请先在订单页接单或取消。",
  "{count} paid pickup orders are waiting for Accept (refunded automatically from {time}). Accept or cancel them in Orders first.":
    "还有 {count} 单已付款的自取单待接单（{time} 起自动退款）。请先在订单页接单或取消。",

  ", when {value}.": "，在{value}。",
  "BOP support renews tax setup: call BOP support before then, or the store cannot take orders after that.":
    "税务设置由 BOP 支持续期：请在此之前致电 BOP 支持，否则之后门店无法接单。",

  "Mark all not collected ({count})": "全部标记未取餐（{count}）",
  "Close the pickups nobody collected": "关闭没人来取的自取单",
  "The store has closed for today. These ready orders were not collected:":
    "今天已打烊。这些做好的订单没有人来取：",
  "not closed yet": "尚未关闭",
  "Recorded with the reason: store closing. Not refunded; a manager can still refund.":
    "记录原因：打烊。不自动退款，经理仍可退款。",
  "I checked the pickup shelf and nobody collected these orders":
    "我已检查取餐架，这些订单都没人取",
  "Retry the {count} not closed": "重试未关闭的 {count} 单",
  "Closed {done} of {count}.": "已关闭 {done}/{count} 单。",
  "Some orders were not closed. They may have changed on another screen; retry, or close them one by one.":
    "有些订单没有关闭。可能已在其他屏幕上改变；请重试，或逐单关闭。",

  "A pause can last up to 4 hours. To stop for longer, add a closure for today in Hours, or turn the service off in Store features.":
    "暂停最长 4 小时。要停更久，请在营业时间里添加今天的休息，或在门店功能里关闭这项服务。",
  "An earlier {value} save must be recovered before another save.":
    "再次保存前，需先恢复之前的{value}保存。",
  "An ingredient": "一种配料",
  "An item can't be sold right now (it may have just sold out). Check the order and send again. Nothing was sent or charged.":
    "有商品目前不能售卖（可能刚刚售罄）。请检查订单后重新发送。未发送任何内容，也未收费。",
  "An item has only {left} left. Remove it and add {left2} back, then send again. Nothing was sent or charged.":
    "有一项商品只剩 {left} 份。请移除后加回 {left2} 份，再重新发送。未发送任何内容，也未收费。",
  "An item on this menu": "此菜单上的一件商品",
  "An open issue on this order must be resolved first. Check the Exceptions page.":
    "需先解决这笔订单的一个未处理问题。请在异常页查看。",
  "An option that has been saved cannot be removed, because orders refer to it; clear “Offered” to stop customers choosing it.":
    '已保存的选项不能删除，因为订单引用了它；请取消勾选"提供"以停止让顾客选择。',
  "An original review submission must be recovered before saving, submitting or selecting another template.":
    "保存、提交或选择其他模板前，需先恢复原来的审核提交。",
  "An owner or finance member who did not ask for this refund must approve it.":
    "需由一位未提出此退款申请的店主或财务人员批准。",
  "Another administrator must approve this change.": "需由另一位管理员批准此更改。",
  "Another classification in use already has that name. Choose a different name.":
    "另一个使用中的税类已有这个名称。请换一个名称。",
  "Sent to the kitchen. {totalMinor} with tax goes on the table's bill.":
    "已送厨房。含税 {totalMinor} 记入本桌账单。",
  "About {value} before tax. It goes on the table's bill; the table pays once at the end.":
    "税前约 {value}。记入本桌账单，这桌最后一起结账。",
  "Table {value} round sent to the kitchen": "{value} 桌这一轮已送厨房",
  "Round total incl. tax": "本轮含税合计",
  "Nothing to charge now. The round is on the table's bill; the table pays once at the end, tip included.":
    "现在不用收款。这一轮已记入本桌账单，这桌最后一起结账，小费也在那时选。",
  "Nothing to charge now. The round is on the table's bill; the table pays once at the end.":
    "现在不用收款。这一轮已记入本桌账单，这桌最后一起结账。",
  "Another order for this table": "这张桌台的另一笔订单",
  "Another person with Owner access must approve this configuration. You cannot approve a change you made.":
    "需由另一位有店主权限的人批准此配置。你不能批准自己提出的更改。",
  "Another price book of the Brand already uses this code.": "品牌中已有其他价目表使用了这个代码。",
  "Another product or size of the Brand already uses this code.":
    "品牌中已有其他商品或规格使用了这个代码。",
  "Another recipe of the Brand already uses this code.": "品牌中已有其他配方使用了这个代码。",
  "Another staff member": "另一位员工",
  "Anyone signed in on it with a PIN is signed out, and it will need to be set up again.":
    "用 PIN 在上面登录的人都会被退出登录，之后需要重新设置。",
  Approval: "审批",
  "Approval and history": "审批与记录",
  "Approval needs someone other than the person who submitted the menu, holding menu approval.":
    "批准需要由提交菜单者以外、持有菜单审批权限的人进行。",
  "Approval requires an authorized reviewer other than the person who made the change.":
    "批准需要由提出更改者以外的授权审核人进行。",
  Approvals: "审批",
  "Approvals unavailable": "审批暂不可用",
  Approve: "批准",
  "Approve a refund above the requester's limit": "批准超出申请人额度的退款",
  "Approve a submitted Menu version": "批准已提交的菜单版本",
  "Approve adjustments above threshold": "批准超过阈值的调整",
  "Approve an Option Set": "批准选项组",
  "Approve and post differences": "批准并过账差异",
  "Approve and refund {amountMinor}": "批准并退款 {amountMinor}",
  "Approve and send refund": "批准并发送退款",
  "Approve card machine refund of {amountMinor}": "批准刷卡机退款 {amountMinor}",
  "Approve configuration independently": "独立批准配置",
  "Approve configuration on my own": "自行批准配置",
  "Approve cost": "批准成本",
  "Approve cost on my own": "自行批准成本",
  "Approve count variances above threshold": "批准超过阈值的盘点差异",
  "Approve feature control changes": "批准功能控制更改",
  "Approve food safety": "批准食品安全",
  "Approve food safety on my own": "自行批准食品安全",
  "Approve hours on my own": "自行批准营业时间",
  "Approve my own refund of {amountMinor}": "自行批准我的退款 {amountMinor}",
  "Approve on my own": "自行批准",
  "Approve or reject a Store role change": "批准或拒绝门店角色更改",
  "Approve price book changes": "批准价目表更改",
  "Approve receipt template": "批准收据模板",
  "Approve receipt template on my own": "由我自行批准收据模板",
  "Approve recipe versions (cost and food-safety review)": "批准配方版本（成本和食品安全审核）",
  "Approve reviewed configuration": "批准已审核的配置",
  "Approve reviewed drafts": "批准已审核的草稿",
  "Approve stock transfers": "批准库存调拨",
  "Approve the Brand allergen list before declaring ingredients.":
    "申报配料前，请先批准品牌过敏原清单。",
  "Approve the Brand allergen registry": "批准品牌过敏原清单",
  "Approve the Store live gate": "批准门店上线检查",
  "Approve the recorded allergen list": "批准已记录的过敏原清单",
  "Approve this list on my own": "由我自行批准这份清单",
  "Approve waste above threshold": "批准超过阈值的报损",
  "Approve your own change": "批准你自己的更改",
  "Approve your own configuration": "批准你自己的配置",
  "Approve your own receipt template": "批准你自己的收据模板",
  "Approve {value} on my own": "自行批准{value}",
  Approved: "已批准",
  "Approved by you alone as sole operator. You can now publish it.":
    "已由你作为独立经营者单独批准。现在可以发布。",
  "Approved by {value}": "由 {value} 批准",
  "Approved request still being sent": "已批准的申请仍在发送中",
  "Approved ·": "已批准 ·",
  "Approved — not sent yet": "已批准 — 尚未发送",
  "Approved — ready to publish": "已批准 — 可以发布",
  "Approved — refund it on the store's card machine, then record it":
    "已批准 — 请在门店刷卡机上退款，然后记录",
  "Approved — sending not finished": "已批准 — 发送未完成",
  "Approved — sending result unknown": "已批准 — 发送结果未知",
  "Approved — sending to the card provider": "已批准 — 正在发送给发卡方",
  "Approved — sent, waiting for the card provider's answer": "已批准 — 已发送，等待发卡方回复",
  "Approved, but sending was not confirmed. Retry sending: the same refund is reused and the customer is never refunded twice.":
    "已批准，但发送未确认。请重试发送：会沿用同一笔退款，顾客绝不会被重复退款。",
  "Approved, but the refund has not been sent yet. Retry sending: the same refund is reused and the customer is never refunded twice.":
    "已批准，但退款尚未发送。请重试发送：会沿用同一笔退款，顾客绝不会被重复退款。",
  "Approved, not yet active": "已批准，尚未生效",
  "Approved, not yet published": "已批准，尚未发布",
  "Approved, waiting to be published": "已批准，等待发布",
  "Approved. Refund {amountMinor} on the store's card machine to the card the customer paid with, then record it on the payment page with the slip reference. The refund counts on the day it is made on the machine.":
    "已批准。请在门店刷卡机上向顾客付款所用的卡退款 {amountMinor}，然后在付款页记录并填写签购单参考号。退款计入在刷卡机上办理当天。",
  "Approved. Sending the refund to the card provider…": "已批准。正在把退款发送给发卡方…",
  "Approved. The payment provider has not confirmed it yet; send it again to get its answer.":
    "已批准。支付方尚未确认；请再次发送以获取其回复。",
  "Approving…": "正在批准…",
  Archive: "归档",
  "Archive a Menu release": "归档菜单版本",
  "Archive option set": "归档选项组",
  "Archive recipe": "归档配方",
  "Archive releases": "归档版本",
  Archived: "已归档",
  "Archived sets cannot be added to products. Products already using it keep it until you remove it from them.":
    "已归档的选项组不能添加到商品。已在使用它的商品会保留它，直到你从中移除。",
  "Archived — it cannot be added to products.": "已归档 — 不能添加到商品。",
  Area: "区域",
  "As issued by the province. Leave empty if you do not charge PST.":
    "按省政府签发的填写。如果不收 PST，请留空。",
  "As soon as it is published": "发布后立即生效",
  "Ask a manager to check and close them.": "请店长核对并关闭它们。",
  "Ask a manager to create one on the Table QR codes page, then take the order.":
    '请店长在"桌台二维码"页面创建一个，然后再点单。',
  "Ask a manager to create one on the Table QR codes page.": '请店长在"桌台二维码"页面创建一个。',
  "Ask a manager to record its payment.": "请店长记录它的付款。",
  "Ask an Owner to approve or decline it.": "请店主批准或拒绝。",
  "Ask the customer to read the 6-digit pickup code on their order page. A matching code does not hand the order over by itself.":
    "请顾客读出订单页上的 6 位取餐码。取餐码匹配本身并不等于交付。",
  "Asked by": "申请人",
  Assign: "指派",
  "Assign a Store task": "指派门店任务",
  "Assign payment difference": "指派付款差异",
  "Assign to": "指派给",
  "Assign to me": "指派给我",
  Assigned: "已指派",
  "At least": "至少",
  "At least {n} left": "至少还剩 {n}",
  "At this Store": "本门店",
  "Atikokan, Ontario": "阿蒂科肯，安大略省",
  "Attach live-gate evidence": "附加上线检查证据",
  "Draft details": "草稿内容",
  "Authoring integration required": "需要接入编辑功能",
  "Authorized Store": "已授权门店",
  "Authorized Stores": "已授权门店",
  "Auto-refresh every 10 s": "每 10 秒自动刷新",
  Available: "空闲",
  "Available for some order types": "部分订单类型可供应",
  "Available to order": "可售",
  "Available query coverage": "可用的查询范围",
  "Awaiting customer action": "等待顾客操作",
  "Awaiting payment": "待付款",
  "Awaiting payment method": "等待付款方式",
  Back: "返回",
  "Back in progress · Marked done too early": "重新制作 · 过早标记了完成",
  "Back in stock": "恢复库存",
  "Back room": "后仓",
  "Back to Tables": "返回桌台",
  "Back to allergens": "返回过敏原",
  "Back to home": "返回首页",
  "Back to items": "返回品项",
  "Back to menus": "返回菜单",
  "Back to options": "返回选项",
  "Back to prices": "返回价格",
  "Back to products": "返回商品",
  "Back to receiving": "返回收货",
  "Back to roles": "返回角色",
  "Back to staff": "返回员工",
  "Base unit {unitCode}": "基本单位 {unitCode}",
  "Base unit {value}": "基本单位 {value}",
  "Based on": "依据",
  "Batch recipes are used as sub-recipes, not by SKUs.":
    "批量配方作为子配方使用，不由 SKU 直接使用。",
  "Before it can be published": "发布之前",
  "Before refunds": "退款前",
  "Before saving": "保存前",
  "Before you close": "打烊前",
  "Start checkout for this table: the guests can't send more rounds.":
    "这桌开始结账：顾客不能再加菜。",
  "Being cleaned": "清洁中",
  "Being made": "制作中",
  "Being remade": "重做中",
  "Blanc-Sablon, Quebec": "布朗萨布隆，魁北克省",
  "Block when stock would go negative": "库存将变为负数时阻止",
  Blocked: "受阻",
  "Brand Owner": "品牌所有者",
  "Brand default": "品牌默认",
  "Brand or Store settings": "品牌或门店设置",
  "Brand settings": "品牌设置",
  "Brand settings are the same as the live Store's.": "品牌设置与当前门店相同。",
  "Brand settings differ from the live Store's. Use the live Store's settings above.":
    "品牌设置与当前门店不同。请使用上方当前门店的设置。",
  "Brand settings: {value}": "品牌设置：{value}",
  "British Columbia": "不列颠哥伦比亚省",
  "Built-in role": "内置角色",
  "Business Date": "营业日",
  "Business Day Start": "营业日开始时间",
  "Business date {businessDate}": "营业日 {businessDate}",
  "Business day": "营业日",
  "Business day start": "营业日开始时间",
  "Business day starts at (local time)": "营业日开始于（当地时间）",
  "Business day starts at {businessDayStartLocalTime}.":
    "营业日从 {businessDayStartLocalTime} 开始。",
  "Business day totals differ from the payment provider": "营业日合计与支付方不一致",
  "Business day {from}": "营业日 {from}",
  "Business day: {businessDate}": "营业日：{businessDate}",
  "Business name": "商家名称",
  "Business phone with country code": "带国家代码的商家电话",
  "Busy for a moment": "暂时繁忙",
  By: "记录人",
  "By day": "按天",
  "By order type": "按订单类型",
  "By payment": "按付款方式",
  "By the store-time hour the payment was taken{value}.": "按收款时的门店时间小时{value}。",
  "By {recordedBy} · value ${valueMinor}{value}{value2}":
    "由{recordedBy}记录 · 价值 ${valueMinor}{value}{value2}",
  "Cached summaries cannot authorize drill-down or export.": "缓存的汇总不能授权下钻或导出。",
  "Call {value}": "致电 {value}",
  "Cambridge Bay, Nunavut": "剑桥湾，努纳武特地区",
  Canada: "加拿大",
  "Canadian dollars": "加元",
  "Canadian dollars ($)": "加元（$）",
  Cancel: "取消",
  "Cancel a Store task": "取消门店任务",
  "Cancel an order or batch under policy": "按政策取消订单或批次",
  "Cancel count": "取消盘点",
  "Cancel invitation": "取消邀请",
  "Cancel item and refund": "取消商品并退款",
  "Cancel items": "取消商品",
  "Cancel items from order {orderNumber}": "取消 {orderNumber} 号单中的商品",
  "Cancel items from round {sequence} of order {orderNumber}":
    "取消 {orderNumber} 号单第 {sequence} 轮中的商品",
  "Cancel only if it wasn't: the round never goes to the kitchen and its items go back to stock. If a charge still comes through later, it is refunded to the guest automatically.":
    "只有在未扣款时才取消：这一轮不会发送到厨房，商品退回库存。如果之后仍有扣款到账，会自动退还给顾客。",
  "Cancel order": "取消订单",
  "Cancel order and refund": "取消订单并退款",
  "Cancel order {orderNumber}": "取消 {orderNumber} 号单",
  "Cancel remake": "取消重做",
  "Cancel remake of {displayName}": "取消重做{displayName}",
  "Cancel remake of {displayName}, {orderLabel}": "取消重做{displayName}，{orderLabel}",
  "Cancel round": "取消这一轮",
  "Cancel round and refund": "取消这一轮并退款",
  "Cancel round {roundNumber}": "取消第 {roundNumber} 轮",
  "Cancel round {sequence} of order {orderNumber}": "取消 {orderNumber} 号单的第 {sequence} 轮",
  "Cancel the round and refund": "取消这一轮并退款",
  "Cancel unpaid round {roundNumber}": "取消未付款的第 {roundNumber} 轮",
  "order {orderNumber}": "{orderNumber} 号单",
  "table {stableLabel}": "{stableLabel} 桌",
  "Cancel unpaid round {roundNumber} of {orderLabel}?":
    "{orderLabel}：取消未付款的第 {roundNumber} 轮？",
  "Cancel {count} items and refund": "取消 {count} 项并退款",
  "Cancel {length} rounds and refund": "取消 {length} 轮并退款",
  Cancelled: "已取消",
  "Cancelled before payment": "付款前已取消",
  "Cancelled by store": "门店已取消",
  "Cancelled items refund": "取消商品的退款",
  "Cancelled unpaid rounds": "已取消的未付款轮次",
  "Cancelled · not paid": "已取消 · 未付款",
  "Cancelled · refund pending · ": "已取消 · 退款处理中 · ",
  "Cancelled · refunded · ": "已取消 · 已退款 · ",
  "Cancelled. It was already refunded in full; nothing more was refunded.":
    "已取消。此前已全额退款；未再退款。",
  "Cancelled. The customer's refund has started.": "已取消。顾客的退款已开始。",
  "Cancelling remake": "正在取消重做",
  "Cancelling…": "正在取消…",
  Capacity: "座位数",
  "Capital letters, digits and hyphens; it cannot be changed after the product is created.":
    "大写字母、数字和连字符；创建商品后不能更改。",
  "Capture deadline exceeded": "超过收款截止时间",
  "Captured {capturedAmountMinor} · refunded {refundedAmountMinor}":
    "已收款 {capturedAmountMinor} · 已退款 {refundedAmountMinor}",
  "Card declined? Try another card. Not paying? Leave it: the order is released at {payBy}.":
    "卡被拒了？请换一张卡。不付了？不用处理：订单会在 {payBy} 释放。",
  "Card declined? Try another card. Nothing goes to the kitchen until this is recorded; after {payBy} it can no longer be paid here and must be sent again.":
    "卡被拒了？请换一张卡。记录付款前不会发送到厨房；{payBy} 之后不能在此付款，需要重新发送。",
  "Card machine net": "刷卡机净实收",
  "Card machine totals": "刷卡机合计",
  "Card payment not confirmed by the card provider (due {at}) · ask the guest if they were charged; if not, cancel the round (a later charge is refunded automatically)":
    "发卡方未确认刷卡付款（截止 {at}）· 请问顾客是否已被扣款；如未扣款，请取消这一轮（之后的扣款会自动退回）",
  "Card-machine payments could not be read.": "无法读取刷卡机付款。",
  "Case: {caseState}": "案件：{caseState}",
  "Catalog category archive": "商品分类归档",
  "Catalog category create": "商品分类创建",
  "Catalog category export": "商品分类导出",
  "Catalog category history read": "商品分类记录查看",
  "Catalog category import": "商品分类导入",
  "Catalog category read": "商品分类查看",
  "Catalog category reorder": "商品分类排序",
  "Catalog category restore": "商品分类恢复",
  "Catalog category update": "商品分类更新",
  "Catalog option set archive": "选项组归档",
  "Catalog option set create": "选项组创建",
  "Catalog option set export": "选项组导出",
  "Catalog option set history read": "选项组记录查看",
  "Catalog option set import": "选项组导入",
  "Catalog option set read": "选项组查看",
  "Catalog option set restore": "选项组恢复",
  "Catalog option set update": "选项组更新",
  "Catalog product approve": "商品批准",
  "Catalog product archive": "商品归档",
  "Catalog product availability manage": "商品供应管理",
  "Catalog product create": "商品创建",
  "Catalog product discontinue": "商品停售",
  "Catalog product export": "商品导出",
  "Catalog product history read": "商品记录查看",
  "Catalog product identity update": "商品标识更新",
  "Catalog product import": "商品导入",
  "Catalog product publish": "商品发布",
  "Catalog product read": "商品查看",
  "Catalog product restore": "商品恢复",
  "Catalog product resume": "商品重新上架",
  "Catalog product submit": "商品提交",
  "Catalog product suspend": "商品暂停",
  "Catalog product update": "商品更新",
  "Catalog product validate": "商品校验",
  "Catalog sku activate": "规格启用",
  "Catalog sku archive": "规格归档",
  "Catalog sku availability manage": "规格供应管理",
  "Catalog sku barcode manage": "规格条码管理",
  "Catalog sku create": "规格创建",
  "Catalog sku discontinue": "规格停售",
  "Catalog sku export": "规格导出",
  "Catalog sku history read": "规格记录查看",
  "Catalog sku import": "规格导入",
  "Catalog sku read": "规格查看",
  "Catalog sku replace": "规格替换",
  "Catalog sku restore": "规格恢复",
  "Catalog sku resume": "规格重新上架",
  "Catalog sku suspend": "规格暂停",
  "Catalog sku update": "规格更新",
  "Catching up with new orders": "正在同步新订单",
  Catering: "餐饮外送",
  Change: "更改",
  "Change not applied": "更改未生效",
  "Change recorded.": "已记录更改。",
  "Change the safe filters.": "请调整安全筛选条件。",
  "Change the safe search or status filter.": "请调整安全搜索或状态筛选。",
  "Change waiting from someone else": "其他人的更改在等待",
  Changed: "已更改",
  Changes: "更改",
  "Changes reach customers when a menu with a product that uses this set is next published. Each option needs a price (it can be 0) before customers can choose it.":
    "含有使用此选项组的商品的菜单下次发布后，更改才会到达顾客。每个选项都需要价格（可以为 0），顾客才能选择。",
  Channel: "渠道",
  "Charge details": "扣款详情",
  "Charge each on the card machine and record it here before its time ends, or it is released and its items go back to stock.":
    "请逐一在刷卡机上收款，并在时间结束前在此记录，否则会被释放，商品退回库存。",
  "Charge of {amountMinor} taken": "已扣款 {amountMinor}",
  "Take payment by {at} · released if unpaid": "请在 {at} 前收款 · 未付款将释放",
  "Charge that matches no order": "没有对应订单的扣款",
  "Charge the payment provider took that matches no order: {count} · {amountMinor}. Review it in":
    "支付方收取但没有对应订单的款项：{count} · {amountMinor}。请在以下位置核查：",
  "Charge {amount} on the card machine first, then record it here. The kitchen starts this order once it is recorded.":
    "请先在刷卡机上收款 {amount}，再在此记录。记录后厨房才开始制作这一单。",
  "Charge {amount} on the card machine first, then record it here. The kitchen starts this round once it is recorded.":
    "请先在刷卡机上收款 {amount}，再在此记录。记录后厨房才开始制作这一轮。",
  "Charge {totalMinor} on the card machine": "在刷卡机上收款 {totalMinor}",
  "Charged by the payment provider": "支付方已扣款",
  "Charged twice": "重复扣款",
  "Charges that match no order": "没有对应订单的扣款",
  "Check again": "再次检查",
  "Check and close": "核对并关闭",
  "Check code": "核对取餐码",
  "Check pickup code": "核对取餐码",
  "Check published receipt template": "检查已发布的收据模板",
  "Check refund": "查看退款",
  "Check refund again": "再次查看退款",
  "Check serving result": "检查上桌结果",
  "Try again. If the system stays down, take the order on paper and record it here afterwards.":
    "请重试。如果系统一直无法使用，请用纸质记录订单，之后再在此录入。",
  "Check the edited settings. Each service interval needs valid times and at least one service mode. Wait times are whole minutes, up to 24 hours (1,440 minutes). A service charge or delivery fee that is On needs a tax classification that is still in use, and every fee that is On needs at least one order type, chosen from the services this setup offers.":
    "请检查已编辑的设置。每个服务时段需要有效的时间和至少一种服务方式。等待时间为整数分钟，最长 24 小时（1,440 分钟）。开启的服务费或配送费需要仍在使用的税类，且每项开启的费用至少要适用于一种订单，只能从本店提供的服务方式中选。",
  "Check the entered details. Phone numbers need a country code; websites must use HTTPS.":
    "请检查填写的信息。电话号码需要国家代码；网站必须使用 HTTPS。",
  "Check the highlighted details and try again.": "请检查高亮的信息后重试。",
  "Check the language, saved receipt styles and the start and end times. An earlier save remains protected.":
    "请检查语言、已保存的收据样式以及开始和结束时间。之前的保存仍受保护。",
  "Check the name and email.": "请检查名字和邮箱。",
  "Check the names: each needs up to 120 characters and cannot contain links or the characters < > { } [ ].":
    "请检查名称：每个最多 120 个字符，且不能包含链接或字符 < > { } [ ]。",
  "Check the slip reference and the paid-at time.": "请核对签购单参考号和付款时间。",
  "That paid-at time is before this store started recording sales in the system. Check when it was paid and enter it again.":
    "这个付款时间早于本店开始在系统里记录销售的时间。请核对实际付款时间后重新填写。",
  "Check the slip reference: letters and numbers only, never the card number.":
    "请核对签购单参考号：只能是字母和数字，绝不能是卡号。",
  "Check the three payment channel settings.": "请检查三项付款渠道设置。",
  "Check what happened to each one, then close it.": "请查清每一项的情况，然后关闭。",
  "Check whether a refund for this day was made directly with the payment provider, or is still waiting for the provider to confirm it (open the order from Orders). ":
    "请检查这一天的退款是否直接在支付方处办理，或仍在等待支付方确认（从订单页打开订单）。",
  "Check whether they were collected; if not, a manager marks them not collected":
    "核对是否已被取走；如果没有，由店长标记为未取餐",
  "Check your connection and refresh. Codes already on the tables keep working.":
    "请检查网络后刷新。已贴在桌上的桌台二维码仍可继续使用。",
  "Check your connection, then refresh.": "请检查网络，然后刷新。",
  "Check your connection, then try again.": "请检查网络，然后重试。",
  Checked: "已核对",
  "Checked again": "已重新核对",
  "Checked again ({count} time)": "已重新核对（{count} 次）",
  "Checked against the day-end settlement when the day closes.": "营业日结束时与日结核对。",
  "Checked in person": "已当面核对",
  "Checked {instant}": "已检查 {instant}",
  Checking: "正在检查",
  "Checking current Store settings…": "正在检查当前门店设置…",
  "Checking how to confirm it is you…": "正在检查如何确认你的身份…",
  "Checking refunds awaiting approval…": "正在检查等待批准的退款…",
  "Checking the code…": "正在核对取餐码…",
  "Checking the refund…": "正在查看退款…",
  "Checking the store system…": "正在检查门店系统…",
  "Checking this table's orders…": "正在检查这张桌台的订单…",
  "Checking what will be refunded…": "正在核对退款金额…",
  "Checking which rounds are still open…": "正在检查哪些轮次仍未完成…",
  "Checking who can approve this template…": "正在检查谁可以批准此模板…",
  "Checking your session…": "正在检查你的登录…",
  "Checking…": "正在检查…",
  "Checkpoint {value}": "检查点 {value}",
  "Chilled (fridge)": "冷藏（冰箱）",
  "Chinese description (中文描述, optional)": "中文描述（可选）",
  "Chinese name": "中文名称",
  "Chinese name (中文名称, optional)": "中文名称（可选）",
  Choice: "选择",
  "Choices customers make on an item, such as milk or an extra shot. Add a set to a product on the product page; customers see it once a menu with that product is published. Source as of":
    "顾客在商品上做的选择，例如奶类或加一份浓缩。在商品页为商品添加选项组；含该商品的菜单发布后顾客才能看到。数据截至",
  "Choices customers make on this product, in the order they see them. Customers see changes when a menu with this product is next published.":
    "顾客在这件商品上要做的选择，按顾客看到的顺序排列。含此商品的菜单下次发布后顾客才会看到更改。",
  "Choose 1 (optional)": "选择 1 项（可选）",
  "Choose 1 (required)": "选择 1 项（必选）",
  "Choose a SKU": "选择 SKU",
  "Choose a quantity of each option": "每个选项选择数量",
  "Choose a reason": "选择原因",
  "Choose a role": "选择角色",
  "Choose a saved template": "选择已保存的模板",
  "Choose a tax classification to turn this on": "请选择税类以开启此项",
  "Choose draft values explicitly. Current Store values are shown in Identity.":
    '请明确选择草稿的值。当前门店的值显示在"身份"中。',
  "Choose one option": "选择一个选项",
  "Choose saved receipt layout": "选择已保存的收据版式",
  "Choose saved required fields": "选择已保存的必备字段",
  "Choose several options": "选择多个选项",
  "Choose the province or territory.": "请选择省或地区。",
  "Choose this Store in the workspace before opening its setup.":
    "打开门店设置前，请先在工作台中选择此门店。",
  "Choose up to 31 days, ending no later than today's business day.":
    "最多选择 31 天，结束日不能晚于今天的营业日。",
  "Choose whether this store uses a service charge, a delivery fee and tips, and which orders each one applies to. Saving the setup draft keeps these choices. It does not set fee amounts or tax rates, and customers are not charged anything new until the store settings are approved and published.":
    "选择本店是否收取服务费、配送费和小费，以及各自适用于哪些订单。存为草稿会保留这些选择。它不设置费用金额或税率，在门店设置经批准并发布之前，不会向顾客收取任何新费用。",
  "Choose who collected it": "选择是谁取的",
  "Choose why": "选择原因",
  "Choose why first. The name and phone on the order then show here.":
    "请先选择原因，随后这里会显示订单上的名字和手机号。",
  "Choose {name}": "选择{name}",
  "Choose {total}{need}": "选择 {total}{need}",
  "Choose “No order limits” when the Store accepts every order it receives; staff pause ordering from Hours & ordering when the kitchen is busy.":
    '当门店接受收到的每一笔订单时，请选择"不限制订单"；厨房忙时，员工可在"营业时间与点单"中暂停点单。',
  "Choose…": "选择…",
  "Your role can't choose a tax classification. Leave the service charge and delivery fee as Not set or Off, or ask the owner to choose one; tips can still be turned on, and you can save the rest of this setup.":
    "你的角色不能选择税类。请将服务费和配送费保持为“未设置”或“关”，或请店主来选择；小费仍可开启，你也可以保存此设置的其余部分。",
  City: "城市",
  "City or town": "城市或镇",
  Claim: "认领",
  "Claim a Store task": "认领门店任务",
  "Claim requires a current eligible Queue member and an authorized write endpoint. Assignment, acknowledgement, source navigation, and resolution require their own approved commands and source permissions. No Task or source state was changed.":
    "认领需要当前符合条件的队列成员和已授权的写入端点。指派、确认、来源跳转和解决各自需要已批准的命令和来源权限。没有更改任何任务或来源状态。",
  Claimed: "已认领",
  "Claimed by another staff member": "已被其他员工认领",
  "Claimed by you": "已由你认领",
  Class: "税类",
  "Classes and rates come from this Store's current tax configuration (internal test rates, not verified tax advice).":
    "税类和税率来自本门店当前的税务配置（内部测试税率，并非经核实的税务意见）。",
  Clear: "清除",
  "Clear filters": "清除筛选",
  "Clear order filters": "清除订单筛选",
  "Clear receipt template choice": "清除收据模板选择",
  "Clear search": "清除搜索",
  "Clear the filters or load another server page.": "清除筛选或加载服务器的另一页。",
  Close: "关闭",
  "Close a dining session and release the table": "关闭堂食会话并释放桌台",
  "Close a kitchen ticket left open from an earlier business day": "关闭较早营业日遗留的厨房票据",
  "Close an order": "关闭订单",
  "Close as not collected": "作为未取餐关闭",
  "Close handoff confirmation": "关闭交付确认",
  "Close menu": "关闭菜单",
  "Close order": "关闭订单",
  "Close result unknown": "关闭结果未知",
  "Close table {stableLabel}": "关闭桌台 {stableLabel}",
  "Close the table": "关台",
  "Close this completed order. Payment and unresolved exceptions will be checked before closing. The dining session stays open.":
    "关闭这笔已完成的订单。关闭前会检查付款和未解决的异常。堂食会话保持开启。",
  "Close this table": "关闭这张桌台",
  "Close ticket": "关闭票据",
  "Close {orderLabel} from {day}?": "关闭 {day} 的{orderLabel}？",
  Closed: "已关闭",
  // Batch 46 (v15 overnight 45): a day open midnight to midnight.
  "Open 24 hours": "24 小时营业",
  "open 24 hours": "24 小时营业",
  "no orders after {time}": "{time} 后停止点单",
  "Closed as not collected after the pickup hold. It was not refunded automatically; a manager can still grant a refund from payments.":
    "取餐保留时间过后作为未取餐关闭。没有自动退款；店长仍可在付款页中退款。",
  "Closed as not collected.": "已作为未取餐关闭。",
  "Closed days match the day-end settlement. Today is checked against it when the day closes.":
    "已关闭的营业日与日结一致。今天会在营业日结束时与日结核对。",
  "Closing order…": "正在关闭订单…",
  "Closing out the rounds…": "正在结束各轮次…",
  "Closing out round {current} of {total}…": "正在结束第 {current} 轮，共 {total} 轮…",
  "{done} of {total} rounds closed out. Stay on this page until every round is closed out.":
    "已结束 {done} 轮，共 {total} 轮。请留在这一页，等所有轮次都结束。",
  "Stay on this page until every round is closed out.": "请留在这一页，等所有轮次都结束。",
  "Closing the table…": "正在关台…",
  "Closing the ticket does not refund or cancel the order. If the guest paid and did not get their food, cancel or refund":
    "关闭票据不会退款或取消订单。如果顾客已付款却没拿到餐，请取消或退款",
  "Closing ticket": "正在关闭票据",
  Code: "代码",
  "Code (e.g. FRIDGE-1)": "代码（例如 FRIDGE-1）",
  "Code expired · check in person": "取餐码已过期 · 请当面核对",
  "Code {value}": "代码 {value}",
  "Codes stop working soon": "桌台二维码即将失效",
  Collected: "收款",
  "Collected by": "取餐人",
  "Collected on sales": "销售收款",
  "Collector’s initial": "取餐人姓氏首字母",
  "Command failed": "命令失败",
  Commerce: "商品与菜单",
  "Compare with the machine's batch total": "与刷卡机的批次合计核对",
  "Compared with the menu customers see now (published": "与顾客现在看到的菜单比较（已发布",
  Compensation: "补偿",
  "Compensation reconciliation": "补偿对账",
  "Complete a Store task": "完成门店任务",
  "Complete quantity": "完成数量",
  Completed: "已完成",
  Compliance: "合规",
  Configuration: "配置",
  "Configuration approved by you alone as sole operator.": "配置已由你作为独立经营者单独批准。",
  "Configuration approved by you alone as sole operator. Publish it to change the hours customers see.":
    "配置已由你作为独立经营者单独批准。发布后才会更改顾客看到的营业时间。",
  "Configuration approved.": "配置已批准。",
  "Configuration approved. Published hours remain unchanged until publication.":
    "配置已批准。发布前已发布的营业时间保持不变。",
  "Configuration checked.": "配置已核对。",
  "Configuration created from the saved setup.": "已根据已保存的设置创建配置。",
  "Configuration published.": "配置已发布。",
  "Configuration request unavailable.": "暂时无法提交配置请求。",
  "Configuration response unavailable.": "暂时无法读取配置结果。",
  "Configuration saved. Choose it below, then save the setup draft to keep that selection.":
    "配置已保存。请在下方选择它，然后存为草稿以保留所选。",
  "Configuration sent for approval.": "配置已提交审批。",
  "Configuration unavailable": "配置暂不可用",
  "Configuration waiting from someone else": "其他人的配置在等待",
  "Configure weekly hours": "设置每周营业时间",
  "Confirm and record handoff": "确认并记录交付",
  "Confirm it is you": "确认身份",
  "Confirm it is you by signing in again with your password and authenticator app. After you verify, approvals and refunds can go ahead for 15 minutes.":
    "请用密码和验证器应用重新登录以确认身份。验证后，15 分钟内可以进行审批和退款。",
  "Confirm it is you by signing in again with your password and authenticator app. After you verify, refunds, price changes and staff changes can go ahead on this PIN sign-in until the time shown.":
    "请用密码和验证器应用重新登录以确认身份。验证后，在显示的时间之前，可以用这次 PIN 登录进行退款、价格更改和员工更改。",
  "Confirm it is you by signing in again.": "请重新登录以确认身份。",
  "Confirm it is you with the code from your authenticator app.":
    "请用验证器应用中的验证码确认身份。",
  "Confirm it is you with your authenticator code, then approve again.":
    "请用验证器验证码确认身份，然后再次批准。",
  "Confirm it is you with your authenticator code, then approve.":
    "请用验证器验证码确认身份，然后批准。",
  "Confirm it is you with your authenticator code, then decline.":
    "请用验证器验证码确认身份，然后拒绝。",
  "Confirm it is you with your authenticator code, then publish again.":
    "请用验证器验证码确认身份，然后再次发布。",
  "Confirm it is you with your authenticator code, then review again.":
    "请用验证器验证码确认身份，然后再次审核。",
  "Confirm it is you with your authenticator code, then try again.":
    "请用验证器验证码确认身份，然后重试。",
  "Confirm it's you": "确认身份",
  "Confirm it's you before changing tax classifications.": "更改税类前请先确认身份。",
  "Confirm pickup handoff": "确认取餐交付",
  "Confirm served quantity": "确认上桌数量",
  "Confirm: cancel the invitation for {label}": "确认：取消对{label}的邀请",
  "Confirm: remove {label}": "确认：移除{label}",
  Confirmed: "已确认",
  "Confirmed refund: {amount} ·": "已确认退款：{amount} ·",
  "Connection lost": "网络已断开",
  Contact: "联系方式",
  "Contact configuration": "联系方式配置",
  "Contact details": "联系方式",
  "Contact name": "联系人姓名",
  Contacts: "联系方式",
  Contains: "含有",
  "Contains {value}": "含有{value}",
  "Contains: {value}": "含有：{value}",
  "Whole combo contains {value}": "整个套餐含有{value}",
  "Whole combo contains: {value}": "整个套餐含有：{value}",
  "Whole combo may contain {value}": "整个套餐可能含有{value}",
  "Whole combo may contain: {value}": "整个套餐可能含有：{value}",
  "Continue draft": "继续编辑草稿",
  "Continue draft {code}": "继续编辑草稿 {code}",
  "Continue the {value} count ({lineCount} lines)": "继续 {value} 盘点（{lineCount} 行）",
  "Continue to sign in": "继续登录",
  "Continue — {actionLabel}": "继续 — {actionLabel}",
  "Copy of {stableCode}{value}": "{stableCode}{value} 的副本",
  "Correct a stock movement through a compensating movement": "通过冲销记录更正库存变动",
  Cost: "成本",
  "Cost (cents per {unitCode}; empty if unknown)": "成本（每 {unitCode} 的分数；未知则留空）",
  "Cost review recorded.": "已记录成本审核。",
  "Could not be read": "无法读取",
  "Couldn't check for sent orders waiting for payment. Orders lists them too.":
    "无法检查已发送但待付款的订单。订单页也会列出它们。",
  "Couldn't check the PIN. Try again.": "无法核对 PIN。请重试。",
  "Couldn't check whether the table can be closed. Press Check again in a moment. If it keeps happening, press Cancel checkout, then Start checkout again.":
    "暂时无法检查这桌能否关台。请稍后按“再次检查”。如果一直这样，请按“取消结账”，再按“开始结账”。",
  "Couldn't check whether the table can be closed. Press Check again in a moment. If it keeps happening, check the table's order on the Orders page.":
    "暂时无法检查这桌能否关台。请稍后按“再次检查”。如果一直这样，请到订单页查看这桌的订单。",
  "Couldn't load the staff list": "无法加载员工列表",
  "Couldn't load this page": "无法加载此页面",
  "Couldn't read the amount to charge. Try again.": "无法读取应收金额。请重试。",
  "Count one storage location at a time, ideally while the Store is closed. Counters count blind; a manager explains the differences and posts them.":
    "一次清点一个存放位置，最好在门店不营业时进行。清点人盲盘；由店长说明差异并过账。",
  "Count what the Store holds before it opens. Posting turns the count into the Store's opening stock, once. Source as of":
    "开业前清点门店的库存。过账后盘点即成为门店的期初库存，只此一次。数据截至",
  "Count · {location}": "盘点 · {location}",
  Counted: "已清点",
  "Counted by": "清点人",
  "Counted from {partOfList} only": "仅统计{partOfList}",
  "Counted until": "计算至",
  "Counted {value}{value2}": "已清点 {value}{value2}",
  Counter: "柜台",
  "Counter order": "柜台点单",
  "Counter order request failed": "柜台点单请求失败",
  "Counter order unavailable": "柜台点单暂不可用",
  Counting: "清点中",
  "Country code": "国家代码",
  "Counts appear here once started.": "开始后，盘点会显示在这里。",
  "Create a Store task": "创建门店任务",
  "Create a code for table {stableLabel}?": "为桌台 {stableLabel} 创建桌台二维码？",
  "Create a new configuration from the saved setup.": "根据已保存的设置创建新配置。",
  "Create a product for each item on your menu, with one size or several.":
    "为菜单上的每件商品创建一个商品，可以有一个或多个规格。",
  "Create a recipe for each item you sell, and for batch preparations used in them.":
    "为你售卖的每件商品，以及其中用到的批量预制品，各创建一个配方。",
  "Create a set for each choice customers make, for example Milk or Extra shot.":
    '为顾客的每一种选择创建一个选项组，例如"奶类"或"加浓缩"。',
  "Create an order on behalf of a customer": "代顾客创建订单",
  "Create and activate stock-tracked inventory items first.":
    "请先创建并启用需跟踪库存的库存品项。",
  "Create and assign stock counts": "创建并指派盘点",
  "Create and edit recipe drafts": "创建和编辑配方草稿",
  "Create code": "创建桌台二维码",
  "Create configuration from saved setup": "根据已保存的设置创建配置",
  "Create draft": "创建草稿",
  "Create draft role": "创建角色草稿",
  "Create export job": "创建导出任务",
  "Create inventory item": "创建库存品项",
  "Create item": "创建品项",
  "Create one on": "请先在",
  "Create option set": "创建选项组",
  "Create or duplicate a Store role": "创建或复制门店角色",
  "Create override": "创建例外",
  "Create product": "创建商品",
  "Create publishing drafts": "创建发布草稿",
  "Create the first ingredient or supply the Store stocks.": "创建门店存放的第一种配料或物料。",
  "Create, rename, rezone and deactivate Storage Locations": "创建、重命名、调整区域和停用库位",
  Created: "已创建",
  "Created from saved setup": "根据已保存的设置创建",
  "Creating a new configuration from the saved setup replaces it; or withdraw it to stop it being approved.":
    "根据已保存的设置创建新配置会替换它；或撤回它以停止审批。",
  "Creston, British Columbia": "克雷斯顿，不列颠哥伦比亚省",
  Critical: "严重",
  "Critical {critical}": "严重 {critical}",
  Currency: "货币",
  "Current orders": "当前订单",
  "Current orders could not be loaded": "无法加载当前订单",
  "Current published configuration": "当前已发布的配置",
  "Current timezone": "当前时区",
  "Current until": "有效至",
  "Current version": "当前版本",
  "Current work": "当前工作",
  "Custom role": "自定义角色",
  "Custom role based on {name}": "基于{name}的自定义角色",
  "Customer asked for a refund": "顾客要求退款",
  "Customer chooses": "顾客选择",
  "Customer menu": "顾客菜单",
  "Customer never got the pickup code": "顾客没有收到取餐码",
  "Customer no longer wants it": "顾客不想要了",
  "Customer not coming? If they told you, choose Customer request. If they just never came, keep the order: once it is ready and the one-hour pickup hold has passed, close it as not collected in":
    '顾客不来了？如果顾客告诉你了，请选择"顾客要求"。如果只是一直没来，请保留订单：做好且超过一小时取餐保留时间后，在以下位置作为未取餐关闭：',
  "Guests pay online by card": "顾客在线刷卡",
  "Customer ordering app": "顾客点单应用",
  "Customer receipts show no GST/HST registration number. If the business is registered for GST/HST (or QST/PST), the Owner adds the number so receipts can be used as tax receipts.":
    "顾客收据不显示 GST/HST 登记号。如果商家已登记 GST/HST（或 QST/PST），请店主添加号码，以便收据可作为税务收据使用。",
  "Customer receipts show your business name, the store address, each tax with its rate, and the registration numbers below. Customers see your privacy notice link where they enter their contact details and on their receipt. Enter only your own registered numbers and notice; leave a number empty if the business is not registered for that tax.":
    "顾客收据会显示你的商家名称、门店地址、各项税及其税率，以及下面的登记号。顾客在填写联系方式的地方和收据上会看到你的隐私声明链接。只填写你自己的登记号和声明；如果商家未登记某项税，请把该号码留空。",
  "Customer request": "顾客要求",
  "Customer view not shown": "不显示顾客视图",
  Customers: "顾客",
  "Customers at this Store don't see these items on the published menu until they are offered here: ":
    "在本店提供之前，本店顾客不会在已发布的菜单上看到这些商品：",
  "Customers at this Store see a size only when it is offered here, priced and on a published menu.":
    "只有在本门店提供、已定价并在已发布菜单上的规格，本门店的顾客才能看到。",
  "Customers call this number about their order.": "顾客就订单问题拨打这个号码。",
  "Customers can order an item on a published menu only where it is offered and not sold out; ingredient stock is checked again when they order.":
    "只有在本店提供且未售罄的情况下，顾客才能点已发布菜单上的商品；下单时会再次检查配料库存。",
  "Customers cannot open this store’s menu until its name and address are published.":
    "门店名称和地址发布之前，顾客无法打开本店的菜单。",
  "Customers could not meet the minimum with the options offered.":
    "用现有选项，顾客无法达到最低选择数量。",
  "Customers keep seeing the published menu until the revision is published.":
    "在修订版发布之前，顾客仍看到已发布的菜单。",
  "Customers see now:": "顾客现在看到：",
  "Customers see the description and photo after the menu is next published.":
    "菜单下次发布后，顾客才会看到描述和照片。",
  "Customers see this name on the menu, their order page, the pickup screen and their receipt, and use the address and phone to reach the store. Receipts already issued keep the name they were issued with.":
    "顾客会在菜单、订单页、取餐屏和收据上看到这个名称，并用地址和电话联系门店。已开出的收据保留开出时的名称。",
  "Customers see: {value}": "顾客看到：{value}",
  "Customers who choose 中文 see this name; without it they see the name above.":
    '选择"中文"的顾客会看到这个名称；没有填写时显示上面的名称。',
  "Customers who choose 中文 see this; without it they see the description above.":
    '选择"中文"的顾客会看到这段描述；没有填写时显示上面的描述。',
  "Cycle count": "循环盘点",
  "Cycle count (routine)": "循环盘点（日常）",
  Damaged: "损坏",
  "Dashboard not found": "未找到看板",
  "Dashboard unavailable": "看板暂不可用",
  "Data may be out of date": "数据可能已过时",
  "Date and time": "日期和时间",
  "Dated exceptions": "特定日期例外",
  "Dawson City, Yukon": "道森市，育空地区",
  "Dawson Creek, British Columbia": "道森克里克，不列颠哥伦比亚省",
  Day: "日",
  "Day totals": "当天合计",
  Deactivate: "停用",
  "Deactivate a Store role": "停用门店角色",
  Deactivated: "已停用",
  "Decide once the store is back online.": "请在门店恢复联网后处理。",
  "Decision time ended · refund pending": "处理时间已过 · 退款处理中",
  Declaration: "申报",
  "Declaration recorded. Recipes using this ingredient must be saved again to carry it.":
    "申报已记录。使用该配料的配方需重新保存才会带上它。",
  Declarations: "申报",
  Declared: "已申报",
  "Declared allergens": "已申报的过敏原",
  "Declared — expires within 30 days": "已申报 — 30 天内到期",
  "Decline reason": "拒绝原因",
  "Decline refund": "拒绝退款",
  "Decline this change": "拒绝此更改",
  "Decline this configuration": "拒绝此配置",
  "Decline version {configurationVersion}": "拒绝版本 {configurationVersion}",
  "Decline version {configurationVersion}? It stays in the history and cannot be approved or published. The person who made it sees that it was declined{value}.":
    "拒绝版本 {configurationVersion}？它会保留在记录中，不能再被批准或发布。提出更改的人会看到它已被拒绝{value}。",
  "Decline version {configurationVersion}? It stays in the history and cannot be approved or published. {value} sees that it was declined{value2}, and can make a new change.":
    "拒绝版本 {configurationVersion}？它会保留在记录中，不能再被批准或发布。{value}会看到它已被拒绝{value2}，并可以提出新的更改。",
  Declined: "已拒绝",
  "Declined — nothing was refunded": "已拒绝 — 未退款",
  "Declined, will not be published": "已拒绝，不会发布",
  Default: "默认",
  "Default for products without their own": "未设置税类的商品的默认值",
  Delivery: "配送",
  "Delivery fee": "配送费",
  "Delivery temperature °C (optional)": "到货温度 °C（可选）",
  "Describe the photo before saving. Customers who use a screen reader hear this description.":
    "保存前请描述这张照片。使用读屏软件的顾客会听到这段描述。",
  "Describe the photo for customers who use a screen reader, e.g. 'Flat white in a white ceramic cup'.":
    '为使用读屏软件的顾客描述照片，例如"白色陶瓷杯装的馥芮白"。',
  Description: "描述",
  "Description changed": "描述已更改",
  "Description removed": "描述已移除",
  Details: "详情",
  "Details on the order": "订单上的信息",
  Difference: "差异",
  "Differs from the payment provider — look at it": "与支付方不一致 — 请查看",
  "Dine in": "堂食",
  "Dine-in": "堂食",
  "Dining host operation unavailable": "堂食主持人操作暂不可用",
  "Dining host transfer": "转让堂食主持人",
  "Dining progress unavailable": "堂食进度暂不可用",
  "Dining serving progress": "堂食上桌进度",
  "Dining session action": "堂食会话操作",
  "Dining session closure could not be confirmed": "堂食会话关闭未能确认",
  "Dining session request unavailable": "堂食会话请求暂不可用",
  "Dining tables by area": "按区域显示的堂食桌台",
  "Dining unavailable": "堂食暂不可用",
  "Discard draft": "放弃草稿",
  "Discard draft {stableCode}?": "放弃草稿 {stableCode}？",
  "Discard local edits": "放弃本地编辑",
  "Discard this draft": "放弃此草稿",
  "Discard this draft? The menu goes back to its published version and the changes in this draft are set aside (they stay in the menu's history). Customers keep seeing the published menu; nothing changes for them.":
    "放弃此草稿？菜单会恢复为已发布的版本，此草稿中的更改会被搁置（保留在菜单记录中）。顾客仍看到已发布的菜单；对他们没有任何变化。",
  Discarded: "已放弃",
  Discontinued: "已停售",
  Discount: "折扣",
  Discounts: "折扣",
  Dismiss: "忽略",
  "Display name shown to staff": "向员工显示的名称",
  "Display order": "显示顺序",
  Document: "单据",
  "Document (supplier, product and document date or number)":
    "文件（供应商、产品及文件日期或编号）",
  Done: "完成",
  Down: "下移",
  "Download CSV": "下载 CSV",
  "Download the Store's sales reports as CSV files": "下载门店销售报表 CSV 文件",
  "Download {value} as CSV": "下载{value} CSV",
  "Downloaded {fileName} with the code for table {stableLabel}.":
    "已下载{fileName}，里面是 {stableLabel} 桌的二维码。",
  "Downloaded {fileName} with {count} table QR codes.":
    "已下载{fileName}，里面有 {count} 张桌台二维码。",
  Draft: "草稿",
  "Draft discarded.": "草稿已放弃。",
  "Draft discarded. The menu is back to its published version.":
    "草稿已放弃。菜单已恢复为已发布的版本。",
  "Draft saved. It takes effect only after approval and publication.":
    "草稿已保存。只有在批准并发布后才会生效。",
  "Draft — being edited": "草稿 — 编辑中",
  "Draft, not published yet": "草稿，尚未发布",
  "Draft, not yet sent for approval": "草稿，尚未提交审批",
  Dropped: "掉落了",
  Due: "截止",
  "Dumont d’Urville": "迪蒙迪维尔",
  "Duplicate as custom role": "复制为自定义角色",
  "Duplicate order": "重复订单",
  "Duration (minutes)": "时长（分钟）",
  EACH: "个",
  "Each item is marked served in full. Only confirm once they are all on the table.":
    "每项都会按全部数量标记上桌。请确认全部已送到桌上后再确认。",
  "Each item's description and photo exactly as fixed for review on":
    "每件商品的描述和照片，以提交审核时的内容为准：",
  "Each menu item and size, before tax. Options chosen with an item are included in its price. Refunds include dishes cancelled after payment.":
    "每件菜单商品及规格，税前。随商品选择的选项计入其价格。退款包括付款后取消的菜品。",
  "Earlier check of {businessDate}": "{businessDate} 的较早核对",
  "Earlier days · still holding stock": "较早营业日 · 仍占用库存",
  "Earlier payment save did not commit. You can save again.":
    "之前的付款保存未提交。你可以再次保存。",
  "Earlier save confirmed. Choose this saved configuration to use it in the setup draft.":
    "已确认之前的保存。请选择这份已保存的配置，以在设置草稿中使用。",
  "Earlier save did not commit. You can save a new draft.":
    "之前的保存未提交。你可以保存新的草稿。",
  "Earlier save did not commit. You can save again.": "之前的保存未提交。你可以再次保存。",
  Edit: "编辑",
  "Edit Menu drafts": "编辑菜单草稿",
  "Edit Store feature control drafts": "编辑门店功能控制草稿",
  "Edit Store profile, hours and service drafts": "编辑门店资料、营业时间和服务草稿",
  "Edit a role and its permissions": "编辑角色及其权限",
  "Edit and submit a Store role draft": "编辑并提交门店角色草稿",
  "Edit and submit tax configuration": "编辑并提交税务配置",
  "Edit draft": "编辑草稿",
  "Edit in Store Setup": "在门店设置中编辑",
  "Edit inventory item": "编辑库存品项",
  "Edit operating hours": "编辑营业时间",
  "Edit option set": "编辑选项组",
  "Edit price book drafts": "编辑价目表草稿",
  "Edit product": "编辑商品",
  "Edmonton and Calgary, Alberta": "埃德蒙顿和卡尔加里，艾伯塔省",
  "Eligibility is checked again when assigning.": "指派时会再次检查资格。",
  "Email {value}": "发邮件至 {value}",
  "Employee directory unavailable. Check your access and try again.":
    "员工名录暂不可用。请检查你的权限后重试。",
  Empty: "空",
  "End {value}": "结束 {value}",
  "In use until": "使用到",
  "Until the store switches to another receipt template": "直到本店换用别的收据模板",
  "Until a set date and time": "到指定的日期和时间",
  "Ends at (Store time)": "结束时间（门店时间）",
  Year: "年",
  Month: "月",
  "Hour of day": "时",
  // Batch 47 review: the hours editor's end of the day, saved as 23:59:59.
  "Midnight (end of day)": "24:00（当天结束）",
  Minute: "分",
  "{label}: {part}": "{label}：{part}",
  "Ends next day": "次日结束",
  "Ends on the following day": "次日结束",
  English: "英语",
  Chinese: "中文",
  "Enter a 10-digit phone number, for example (416) 555-0100.":
    "请输入 10 位电话号码，例如 (416) 555-0100。",
  "Enter a Canadian postal code, for example K1A 0B1.": "请输入加拿大邮政编码，例如 K1A 0B1。",
  "Enter a positive whole number of minutes.": "请输入正整数分钟数。",
  "Enter a tablet name of 1 to 40 characters.": "请输入 1 到 40 个字符的平板名称。",
  "Enter each wait as whole minutes, from 0 to 1,440 (24 hours). Opening periods on the same day must not overlap.":
    "每项等待时间请填写 0 到 1,440（24 小时）之间的整数分钟。同一天的营业时段不能重叠。",
  "Enter exactly 6 digits.": "请输入正好 6 位数字。",
  "Enter it again": "再次输入",
  "Enter only an initial, such as S***, so the record shows who collected it. Do not enter a full name, phone number or pickup code.":
    "只填一个首字母，例如 S***，以便记录是谁取的。不要填写全名、手机号或取餐码。",
  "Enter the 15-character number from the Canada Revenue Agency: 9 digits, RT, 4 digits (for example 123456789RT0001).":
    "请输入加拿大税务局签发的 15 位号码：9 位数字、RT、4 位数字（例如 123456789RT0001）。",
  "Enter the 16-character number from Revenu Québec: 10 digits, TQ, 4 digits (for example 1234567890TQ0001).":
    "请输入魁北克税务局签发的 16 位号码：10 位数字、TQ、4 位数字（例如 1234567890TQ0001）。",
  "Enter the Merchant workspace for an assigned Store": "进入所分配门店的商户工作台",
  "Enter the city or town.": "请输入城市或镇。",
  "Enter the full web address of your privacy notice, starting with https://":
    "请输入隐私声明的完整网址，以 https:// 开头",
  "Enter the provincial number exactly as issued (letters, digits, hyphens).":
    "请按签发的原样输入省级号码（字母、数字、连字符）。",
  "Enter the six-digit code from your authenticator app.": "请输入验证器应用中的六位验证码。",
  "Enter the store name customers will see.": "请输入顾客将看到的门店名称。",
  "Enter the street address.": "请输入街道地址。",
  "Enter their work email again to send a new invitation": "再次输入其工作邮箱以发送新邀请",
  "Enter them in Store setup → Receipts and tax numbers": '请在"门店设置 → 收据与税号"中填写',
  "Enter your name.": "请输入你的名字。",
  "Enter {name}'s PIN": "输入{name}的 PIN",
  "Entered by mistake": "录入错误",
  "Entered by staff": "员工录入",
  "Entered by staff · awaiting card-machine payment": "员工录入 · 等待刷卡机付款",
  "Entered by staff · record the card-machine payment by {at}{soon} or it is cancelled":
    "员工录入 · 请在 {at}{soon} 前记录刷卡机付款，否则会被取消",
  "Join code:": "入桌码：",
  "Escalate a Store task": "升级门店任务",
  "Every active ingredient has a current declaration.": "所有在用配料都有有效申报。",
  "Every check above has passed.": "上面的每项检查都已通过。",
  "Every check passed.": "每项检查都已通过。",
  "For every store of the brand": "品牌下所有门店通用",
  "Every ingredient used in a recipe needs an allergen declaration taken from its supplier specification, label or manufacturer statement. Recipes carry these declarations; a recipe's food safety review approves them, and menus disclose them to customers.":
    "配方中使用的每种配料都需要依据供应商规格书、标签或生产商声明进行过敏原申报。配方会带上这些申报；配方的食品安全审核批准它们，菜单向顾客公开。",
  "Every line needs a count before submitting, and every difference needs a reason before approval.":
    "提交前每一行都需要清点数，批准前每项差异都需要原因。",
  "Every option needs a name.": "每个选项都需要名称。",
  "Every order made and served or handed over": "每笔订单都已制作并上桌或交付",
  "Every recorded change to this Store’s configuration, newest first.":
    "本门店配置的每一次已记录更改，最新的在前。",
  "Every setting is set.": "每项设置都已设置。",
  "Everything is working.": "一切正常。",
  "Evidence gate:": "证据门槛：",
  "Exact order number": "订单号（精确）",
  Exception: "异常",
  "Exception date": "例外日期",
  "Exception kind": "例外类型",
  "Exception reported": "已报告异常",
  "Exception {value}": "例外 {value}",
  Exceptions: "异常",
  "Exceptions and holidays": "例外和节假日",
  "Exceptions could not be loaded. No action was sent.": "无法加载异常。未发送任何操作。",
  "Exceptions handled or noted for tomorrow": "异常已处理或已记录待明天处理",
  "Exceptions unavailable": "异常暂不可用",
  "Execute an approved refund": "执行已批准的退款",
  Expected: "应有",
  "Expired · refund on card machine": "已过期 · 请在刷卡机上退款",
  "Expired · refunded": "已过期 · 已退款",
  Expiry: "效期",
  "Expiry date": "到期日",
  "Expiry date{value}": "到期日{value}",
  "Expiry warning (days before){value}": "到期提醒（提前天数）{value}",
  "Feature {skuReference}": "推荐{skuReference}",
  Featured: "推荐",
  "Fee amounts are not set here, and the tax classification has not been checked by a tax professional.":
    "此处不设置费用金额，税类也未经税务专业人士核对。",
  Fees: "费用",
  "Fees are set.": "费用已设置。",
  "Fees in the published settings": "已发布设置中的费用",
  "Fees in the recorded settings": "已记录设置中的费用",
  "Fills the price below for each product that offers the option; review, then save.":
    "为提供此选项的每件商品填入下面的价格；核对后保存。",
  "Filter Kitchen work": "筛选厨房工作",
  "Filter Kitchen work items": "筛选厨房工作项",
  "Filter orders on this page": "筛选本页订单",
  "Filters{value}": "筛选{value}",
  "Finalize uploaded media": "完成媒体上传",
  Find: "查找",
  "Find a table": "查找桌台",
  "Find an order · Applied": "查找订单 · 已应用",
  "Find an order": "查找订单",
  "Finding the sign-in page…": "正在查找登录页面…",
  "Close the table. Every order, payment and open problem is checked before the table is free for the next guests.":
    "这桌关台：关台前会检查所有订单、付款和未解决的问题，然后桌台空出给下一桌客人。",
  "Finish signing in in the new window. This page continues when you are done.":
    "请在新窗口中完成登录。完成后此页面会继续。",
  "Finished good": "成品",
  FinishedGood: "成品",
  "First check of {businessDate}": "{businessDate} 的首次核对",
  "First page": "第一页",
  "Follow-up closed: this difference is resolved.": "跟进已关闭：此差异已解决。",
  "Follow-up recorded. Review current follow-up to see the latest. The payment difference stays open until it is resolved.":
    "已记录跟进。查看当前跟进以了解最新情况。付款差异在解决前保持未解决。",
  "Follow-up: {value} · last changed": "跟进：{value} · 最近更改",
  "Food safety": "食品安全",
  "Food-safety review recorded.": "已记录食品安全审核。",
  "For a business run by one owner with no one else who can approve. When it is on and you are the only person who can approve, you may approve your own changes: refunds that need approval (over $100, from an earlier business day or more than 24 hours after payment), new prices (price books and option prices), menus, recipes (including option recipes) and the allergen list, staff roles (giving someone a role), and the Store’s configuration (Store setup, opening hours and the receipt template) before you publish it. You still confirm with your authenticator code, every approval is recorded as approved by you alone, and the day-end settlement shows your own refund approvals for your review.":
    "适用于由一位店主经营、没有其他人可以批准的店。开启后，如果你是唯一可以批准的人，可以批准自己的更改：需要批准的退款（超过 $100、来自较早营业日或付款超过 24 小时）、新价格（价目表和选项价格）、菜单、配方（包括选项配方）和过敏原清单、员工角色（给员工分配角色），以及发布前的门店配置（门店设置、营业时间和收据模板）。你仍需用验证器验证码确认，每次批准都会记录为由你单独批准，日结会显示你自己批准的退款供你核对。",
  "For example “Maple Noodle House – King Street”.": '例如"Maple Noodle House – King Street"。',
  "For security, this screen signs out after {value} minutes without use.":
    "为了安全，此屏幕在 {value} 分钟无人使用后会退出登录。",
  "For someone who no longer works here: ends all their roles at this Store (and their Brand roles), ends their Store assignment and signs them out now. History stays on record.":
    "适用于已离职的人：结束其在本门店的所有角色（及其品牌角色），结束其门店分配，并立即让其退出登录。记录会保留。",
  "Forgot your password or lost your phone? Ask the store owner or manager; they can contact BOP support to reset your sign-in.":
    "忘记密码或手机丢了？请找店主或店长；他们可以联系 BOP 支持重置你的登录。",
  "Fort Nelson, British Columbia": "纳尔逊堡，不列颠哥伦比亚省",
  Found: "已找到",
  French: "法语",
  "Freshness and drill-down lineage": "时效与下钻来源",
  Friday: "星期五",
  From: "从",
  "From Revenu Québec, e.g. 1234567890TQ0001. Leave empty outside Québec.":
    "魁北克税务局签发，例如 1234567890TQ0001。魁北克以外请留空。",
  "From a set date and time": "从指定日期和时间起",
  "From an earlier business day. Check whether it was collected, then close it.":
    "来自较早营业日。请核对是否已被取走，然后关闭。",
  "1 ticket from earlier days": "1 张较早营业日的票据",
  "{length} tickets from earlier days": "{length} 张较早营业日的票据",
  "1 ticket from earlier days to check and close": "1 张较早营业日的票据待核对并关闭",
  "{length} tickets from earlier days to check and close":
    "{length} 张较早营业日的票据待核对并关闭",
  "From earlier days — check and close": "较早营业日 — 请核对并关闭",
  "From now on, new orders at this Store are priced from this book{value}. Orders already quoted keep their prices.":
    "从现在起，本店的新订单按此价目表计价{value}。已报价的订单保持原价。",
  "From the Canada Revenue Agency, e.g. 123456789RT0001.":
    "加拿大税务局签发，例如 123456789RT0001。",
  "From the sub-recipe": "来自子配方",
  "From {businessDate}": "来自 {businessDate}",
  "Front of House": "前台",
  "Frozen (freezer)": "冷冻（冷柜）",
  Fulfillment: "履约",
  "Full count": "全面盘点",
  "Full count (period end)": "全面盘点（期末）",
  "GST/HST registration number": "GST/HST 登记号",
  "Give the set a name.": "请为选项组命名。",
  "Glace Bay, Nova Scotia": "格莱斯贝，新斯科舍省",
  "Go back": "返回",
  "Go to {value}": "前往{value}",
  "Goods received at this Store. Source as of": "本门店收到的货品。数据截至",
  "Goose Bay, Labrador": "古斯贝，拉布拉多",
  "Gross sales": "销售总额",
  "Guest can’t show the code": "顾客无法出示取餐码",
  "Guest doesn't want it any more": "顾客不想要了",
  "Guest sent it back": "顾客退回",
  "Guests are seated at this table now. Their phones stop working with the old code: they scan the new code and enter the table's join code again. Their orders and bill are not affected.":
    "这张桌台现在有顾客。他们的手机将无法再用旧码：需要扫描新码并重新输入桌台的入桌码。他们的订单和账单不受影响。",
  "Guests are seated at this table now. Their phones stop working with this table's code and there is no new code to scan: they ask a staff member to order or pay. Their orders and bill are not affected.":
    "这张桌台现在有顾客。他们的手机将无法再用这张桌台的码，且没有新码可扫：需要找员工点单或付款。他们的订单和账单不受影响。",
  "Guests at this table have items in their shared cart that haven't been sent{value}. Ask them to send or remove those items on their phone, then send this order again.":
    "这张桌台的顾客共享购物车中有尚未发送的商品{value}。请他们在手机上发送或移除这些商品，然后再发送此订单。",
  "Guests have left": "顾客已离开",
  "Guests left": "顾客已离开",
  "Guests may have left · open {open}{suffix}": "顾客可能已离开 · 已开台 {open}{suffix}",
  "Guests scan the code on their table to order and pay. Print each code once. If a sticker is damaged, print it again — the code stays the same. If a code is lost or copied, replace it: the old one stops working at once, and only that table needs a new sticker.":
    "顾客扫描桌上的码来点单和付款。每个码打印一次。如果贴纸损坏，请重新打印 — 码保持不变。如果码丢失或被复制，请更换：旧码会立即失效，只有这张桌台需要新贴纸。",
  "Guests who scan this table's code will be asked to see a staff member. Use this when a table is taken out of service. You can create a new code later.":
    "扫描这张桌台二维码的顾客会被请去找员工。用于桌台停用时。之后可以再创建新码。",
  "Halifax, Nova Scotia and Prince Edward Island": "哈利法克斯，新斯科舍省和爱德华王子岛省",
  "Hand over": "交付",
  "Hand over / sign out": "交接 / 退出",
  "Hand over after checking in person": "当面核对后交付",
  "Handed over": "已交付",
  "Handed over.": "已交付。",
  "Handed over. The list is updating.": "已交付。列表正在更新。",
  "Handle payment and order exceptions": "处理付款和订单异常",
  "Handoff is not available on this device. Ask a manager.": "此设备不能进行交付。请找店长。",
  "Handoff was not confirmed. Close and refresh the queue before another attempt.":
    "交付未确认。请关闭并刷新队列后再尝试。",
  "Handoff was not confirmed. Refresh the queue before another attempt.":
    "交付未确认。请刷新队列后再尝试。",
  "Handover needed": "需要交接",
  "Handover was not recorded or sign-out was not confirmed. Retry before handing over.":
    "交接未记录或退出未确认。交接前请重试。",
  Healed: "已自愈",
  Held: "暂停",
  "Held by:": "占用者：",
  "Held for open orders — recording this waste leaves those orders short; receive stock or recount.":
    "被未完成订单占用 — 记录此报损会导致这些订单短缺；请收货或重新盘点。",
  "Held for open orders — recording this waste makes the shortage bigger; receive stock or recount.":
    "被未完成订单占用 — 记录此报损会扩大短缺；请收货或重新盘点。",
  "Hide join code": "隐藏入桌码",
  High: "高",
  Holiday: "节假日",
  "Holidays and special hours": "节假日和特殊营业时间",
  "Holidays and special hours (changed in Hours & ordering): {value}":
    '节假日和特殊营业时间（在"营业时间与点单"中更改）：{value}',
  Home: "首页",
  "Host transfer recorded at {value}. Refresh participants to see the current host.":
    "已于 {value} 记录主持人转让。刷新参与者查看当前主持人。",
  Hour: "小时",
  // Batch 47: the hours editor's time control (shown in English only).
  Hours: "营业时间",
  "Hours & ordering": "营业时间与点单",
  "Hours & service": "营业时间与服务",
  "Hours and service configuration": "营业时间与服务配置",
  "Hours and service timing": "营业时间与服务时间",
  "Hours and service unavailable": "营业时间与服务暂不可用",
  "How many to remake (of {requiredQuantity})": "重做几份（共 {requiredQuantity} 份）",
  "I approve refunding {amount} in full to the original card": "我批准将 {amount} 全额退回原卡",
  "I checked every allergen against the document named above.":
    "我已对照上述文件逐一核对了每种过敏原。",
  "I checked that no order of this store was paid by this charge":
    "我已核实本店没有任何订单用这笔扣款付款",
  "I checked the pickup shelf and nobody collected this order":
    "我已检查取餐架，没有人取走这笔订单",
  "I checked this refund and approve it on my own": "我已核对此退款，并自行批准",
  "I checked {what} and approve on my own": "我已核对{what}，并自行批准",
  "I confirm the selected table and session action": "我确认所选桌台和会话操作",
  "I confirm the guests have finished ordering": "我确认顾客已点完菜",
  "I confirm this order is complete": "我确认这笔订单已完成",
  "I confirm {quantity} × {displayName} delivered to table {tableLabel}":
    "我确认已将 {quantity} × {displayName}送到桌台 {tableLabel}",
  "I have identified the selected guest and confirm the host transfer":
    "我已确认所选顾客身份，并确认转让主持人",
  "I matched this order, the person collecting it and every item shown":
    "我已核对这笔订单、取餐人以及显示的每一件商品",
  "I run this business on my own": "我独自经营这家店",
  "I understand the old code stops working": "我知道旧码会失效",
  "I understand this table's code stops working": "我知道这张桌台的码会失效",
  "I want a second person to approve": "我希望由第二个人批准",
  Identity: "身份",
  "If online ordering was paused at closing, turn it back on.":
    "如果打烊时暂停了线上点单，请重新开启。",
  "If the guest is still paying on their phone, ask them first.":
    "如果顾客仍在手机上付款，请先问一下。",
  "If the guest won't pay for it, a manager can cancel it here or on the Orders page.":
    "如果顾客不付这一轮，店长可以在此或在订单页取消。",
  "If the guest won't pay for it, cancel it now.": "如果顾客不付这一轮，请立即取消。",
  "If the guests have left": "如果顾客已离开",
  "In Progress": "进行中",
  "In effect": "生效中",
  "In progress": "进行中",
  "In review": "审核中",
  "In use": "使用中",
  "In use at this Store": "本门店使用中",
  "In use from {effectiveFrom}{value}": "自 {effectiveFrom}{value} 起使用",
  "In use from {effectiveFrom}{value}. This is the record of that publication; whether this store uses it is chosen under Published receipt template in Store setup, and it has not been checked by a tax or legal professional.":
    '自 {effectiveFrom}{value} 起使用。这是那次发布的记录；本店是否使用它，在"门店设置"的"已发布收据模板"中选择，且尚未经过税务或法律专业人士核对。',
  InProgress: "进行中",
  Inactive: "未启用",
  "Inactive item": "未启用的品项",
  "Include completed pickups": "包括已完成的取餐",
  "Independent approval confirmed. Publication remains separate.":
    "已确认独立批准。发布仍需另行进行。",
  "Independent approval pending": "等待独立批准",
  Ingredient: "配料",
  "Ingredient changed — declare again": "配料已变更 — 请重新申报",
  "Ingredient to add": "要添加的配料",
  "Ingredient to remove": "要移除的配料",
  "Ingredient to replace": "要替换的配料",
  "Ingredient {value}": "配料 {value}",
  Ingredients: "配料",
  "Ingredients and supplies the Brand stocks. Source as of": "品牌存放的配料和物料。数据截至",
  "Ingredients for Order {orderNumber}{value} returned to stock.":
    "{orderNumber} 号单{value} 的配料已退回库存。",
  "Inherited Brand configuration": "继承的品牌配置",
  Instruction: "做法说明",
  Integrations: "集成",
  "Internal code (letters, digits, - or _)": "内部代码（字母、数字、- 或 _）",
  "Internal test rates": "内部测试税率",
  "Interval {value}": "时段 {value}",
  "Inuvik, Northwest Territories": "伊努维克，西北地区",
  Invalidated: "已失效",
  "Inventory Manager": "库存经理",
  // DEC-BRAND-MULTI-STORE-ONE-INSTALLATION segment 8: staff of the Brand's other Stores.
  "People from your other stores": "你其他门店的员工",
  "Add to this store": "加到这家店",
  "{name} now works at this store. Give them a role below.":
    "{name}已加到这家店。请在下面给他一个角色。",
  // DEC-BRAND-MULTI-STORE-ONE-INSTALLATION segment 7: the Brand view on Reports.
  "Today at each store": "今天各门店",
  "Still to take": "还要收",
  "Open this store": "打开这家店",
  "You don't see this store's sales": "你没有这家店的销售权限",
  "This store can't be read now. Refresh.": "这家店现在读不出来，请刷新。",
  "{counted} of {all} stores": "{all} 家店中的 {counted} 家",
  // DEC-BRAND-MULTI-STORE-ONE-INSTALLATION segment 3a: the Stores page.
  "Your stores": "你的门店",
  "You are here": "当前门店",
  "Switch to this store": "切换到这家店",
  "Open a store": "开新店",
  "For the brand's owner. The new store gets you as its first staff member; its menu, tables and roles are set up next.":
    "品牌店主使用。新店的第一位员工就是你；之后再设置它的菜单、桌台和角色。",
  "Store name (as guests see it)": "店名（客人看到的）",
  "Short code": "简称代码",
  "Store language": "门店语言",
  "Open store": "开店",
  "Opening the store…": "正在开店…",
  "Eastern time (Toronto, Ottawa, Montréal)": "东部时间（多伦多、渥太华、蒙特利尔）",
  "Pacific time (Vancouver)": "太平洋时间（温哥华）",
  "Mountain time (Calgary, Edmonton)": "山地时间（卡尔加里、埃德蒙顿）",
  "Central time (Winnipeg)": "中部时间（温尼伯）",
  "Saskatchewan (Regina, Saskatoon)": "萨斯喀彻温（里贾纳、萨斯卡通）",
  "Atlantic time (Halifax)": "大西洋时间（哈利法克斯）",
  "Newfoundland time (St. John's)": "纽芬兰时间（圣约翰斯）",
  "Atlantic time (Moncton)": "大西洋时间（蒙克顿）",
  "Yukon (Whitehorse)": "育空（白马市）",
  "{name} is opened. Before staff can work there, its roles, setup and go-live check are installed; it then appears in this list. Guests can't order there until it is live.":
    "{name}已开店。员工要在那里工作，还需安装它的角色、设置和上线核对，之后会出现在这个列表里。上线之前客人不能在那里点单。",
  "Only the brand's owner can open a store.": "只有品牌店主可以开新店。",
  "Another store of this brand already uses this code. Choose another code.":
    "这个品牌已有门店用了这个代码，请换一个。",
  "Check the name and code: the code starts with a letter and uses letters, digits, - or _.":
    "请检查店名和代码：代码以字母开头，只能用字母、数字、- 或 _。",
  "This store was already opened with other details. Refresh the page.":
    "这家店已用其他资料开过了，请刷新页面。",
  // v20 DEC-BRAND-MULTI-STORE.
  "Area Manager": "区域经理",
  "Store Manager permissions in each of the Stores they run": "在所管的每家门店有店长的权限",
  "Inventory adjustment execute": "执行库存调整",
  "Inventory count execute": "执行盘点",
  "Inventory item": "库存品项",
  "Inventory item archive": "库存品项归档",
  "Inventory item barcode manage": "库存品项条码管理",
  "Inventory item create": "库存品项创建",
  "Inventory item deactivate": "库存品项停用",
  "Inventory item export": "库存品项导出",
  "Inventory item history read": "库存品项记录查看",
  "Inventory item import": "库存品项导入",
  "Inventory item read": "库存品项查看",
  "Inventory item reorder manage": "库存品项补货管理",
  "Inventory item restore": "库存品项恢复",
  "Inventory item tracking manage": "库存品项跟踪管理",
  "Inventory item unit manage": "库存品项单位管理",
  "Inventory item update": "库存品项更新",
  "Inventory items": "库存品项",
  "Inventory items are unavailable": "库存品项暂不可用",
  "Inventory items, receiving, counts, adjustments and waste": "库存品项、收货、盘点、调整和报损",
  "Inventory movement read": "库存变动查看",
  "Inventory transfer execute": "执行库存调拨",
  "Inventory waste record": "记录报损",
  Invitation: "邀请",
  "Invitation expired": "邀请已过期",
  "Invitation sent again. They'll get a new temporary password; it expires in 7 days.":
    "已重新发送邀请。对方会收到新的临时密码；7 天后过期。",
  "Invitation sent. They'll get an email with a temporary password; it expires in 7 days.":
    "已发送邀请。对方会收到一封含临时密码的邮件；7 天后过期。",
  "Invite a staff member": "邀请员工",
  "Invite, assign, suspend and remove Store staff": "邀请、分配、暂停和移除门店员工",
  Invited: "已邀请",
  "Invited (not signed in yet)": "已邀请（尚未登录）",
  "Invited · email not confirmed": "已邀请 · 邮箱未确认",
  "Invited · email sent": "已邀请 · 邮件已发送",
  "Invoice or delivery note number (optional)": "发票或送货单号（可选）",
  "Iqaluit, Nunavut": "伊卡卢伊特，努纳武特地区",
  "Issue, print, replace and turn off table QR codes": "生成、打印、更换和关闭桌台二维码",
  "Issuer, Store, order number, issue time, items, subtotal, discount, fee, tax, tip, total, payment status and refunded total. Professional and legal review have not been evaluated.":
    "开票方、门店、单号、开票时间、商品、小计、折扣、费用、税、小费、合计、付款状态和已退款合计。尚未经过专业和法律审核。",
  "It could not be checked right now. If an action is refused, sign in again.":
    "目前无法检查。如果操作被拒绝，请重新登录。",
  "It has left the kitchen board. Its ingredients are recorded as used. The order and its payment are unchanged.":
    "它已从厨房看板移除。配料已记为已使用。订单及其付款不变。",
  "It has left the kitchen board. Nothing is recorded as used. The order and its payment are unchanged — cancel or refund it in Orders if the guest should get money back.":
    "它已从厨房看板移除。没有记录任何使用。订单及其付款不变 — 如果顾客应获得退款，请在订单页取消或退款。",
  "It is not needed": "不需要",
  "It is off the board. Anything recorded as waste for it is put back in stock.":
    "它已从看板移除。为它记录的损耗已退回库存。",
  "It is off the board. The first dish stays recorded as waste.":
    "它已从看板移除。第一份仍记为损耗。",
  "It may be marked unavailable, or it may not be set up for orders yet. Check it on the Tables page.":
    "它可能被标记为不可用，或尚未设置好接受点单。请在桌台页查看。",
  "It must be approved and published by": "它必须由以下人员批准并发布：",
  "It must be done by someone other than the person who last changed the draft, who holds price approval.":
    "需由最后修改草稿者以外、持有价格审批权限的人进行。",
  "It takes effect as soon as it is published.": "发布后立即生效。",
  "It was created from this saved setup. To change it, change the setup and save it, then create a new configuration (it replaces version {configurationVersion}); or withdraw it to stop it being approved.":
    "它是根据这份已保存的设置创建的。要更改它，请修改设置并保存，然后创建新配置（会替换版本 {configurationVersion}）；或撤回它以停止审批。",
  "It was paid on the store's card machine: refund {value} on the card machine, then record it here.":
    "这笔订单是用门店刷卡机付款的：请在刷卡机上退款 {value}，再在此记录。",
  "It was refunded on the store's card machine.": "已在门店刷卡机上退款。",
  "It will be recorded as approved by you alone.": "它会被记录为由你单独批准。",
  Item: "品项",
  "Item actions": "品项操作",
  "Item availability": "商品供应",
  "Item availability is unavailable": "商品供应暂不可用",
  "Item missing": "缺少商品",
  "Item sales": "商品销售",
  "Item type": "品项类型",
  "Item {value}": "商品 {value}",
  Items: "商品",
  "Items cancelled. The customer's refund has started.": "商品已取消。顾客的退款已开始。",
  "Items could not be read. Open the order to retry.": "无法读取商品。请打开订单重试。",
  "Items in order {orderLabel}": "{orderLabel} 号单中的商品",
  "Items in this order": "此订单中的商品",
  "Items ordered": "所点商品",
  "Items to cancel": "要取消的商品",
  "Its prices are thrown away and it cannot be published or used at a Store. This cannot be undone. Its code stays taken, so a new price book needs a different code.":
    "它的价格会被丢弃，且不能发布或在门店使用。此操作无法撤销。它的代码仍被占用，因此新价目表需要使用不同的代码。",
  "Just now": "刚刚",
  "Keep draft": "保留草稿",
  "Keep it": "保留",
  "Keep items": "保留商品",
  "Keep open": "保持未关闭",
  "Keep remake": "保留重做",
  "Keep round": "保留这一轮",
  "Keep the description to {description} characters.": "描述请不超过 {description} 个字符。",
  "Keep the draft": "保留草稿",
  "Keep the invitation": "保留邀请",
  "Keep the photo description to {altText} characters.": "照片描述请不超过 {altText} 个字符。",
  "Keep the receipt template in use today": "保留目前使用的收据模板",
  "Keep the template the Store issues receipts with today, or choose a saved template and check its currently effective version for this store language. Save the setup draft separately to keep the selection.":
    "保留门店目前开收据所用的模板，或选择一个已保存的模板，并检查它在本店语言下当前生效的版本。请另外存为草稿以保留所选。",
  "Keep {value}": "保留{value}",
  "Kept for the history of products and fees that used them; they can’t be chosen.":
    "为使用过它们的商品和费用保留记录；不能被选择。",
  Kitchen: "厨房",
  "Kitchen Board is unavailable": "厨房看板暂不可用",
  "Kitchen action could not be confirmed": "厨房操作未能确认",
  "Kitchen action not completed": "厨房操作未完成",
  "Kitchen busy, try again": "厨房繁忙，请重试",
  "Kitchen display": "厨房屏",
  "Kitchen display covered": "厨房屏已遮挡",
  "Kitchen display locked": "厨房屏已锁定",
  "Kitchen display paused": "厨房屏已暂停",
  "Kitchen display sign-in not confirmed": "厨房屏登录未确认",
  "Kitchen display signed out": "厨房屏已退出",
  "Kitchen display work items, remakes, kitchen exceptions and items sold out today":
    "厨房屏工作项、重做、厨房异常以及今天售罄的商品",
  "Kitchen instructions": "厨房做法",
  "Kitchen is remaking {value} — wait for it before handing this order over.":
    "厨房正在重做{value} — 等它做好后再交付这笔订单。",
  "Kitchen remake could not be confirmed": "厨房重做未能确认",
  "Kitchen screen": "厨房屏",
  "Kitchen station": "厨房工位",
  "Kitchen steps": "厨房步骤",
  "Kitchen steps are paused until the board is up to date. It checks again on its own; press Refresh if this stays.":
    "看板更新前厨房步骤暂停。它会自动再次检查；如果一直如此，请按刷新。",
  "Kitchen ticket was not closed": "厨房票据未关闭",
  "Kitchen unavailable": "厨房暂不可用",
  "Kitchen work item unavailable": "厨房工作项暂不可用",
  Language: "语言",
  "Last 7 days": "最近 7 天",
  "Last backup {lastSuccessfulBackupAt}": "最近备份 {lastSuccessfulBackupAt}",
  "Last change {time}": "最近更改 {time}",
  "Last checked": "最近检查",
  "Last checked {updatedAt}": "最近检查 {updatedAt}",
  "Last follow-up before it closed: {value} ·": "关闭前最后一次跟进：{value} ·",
  "Last orders (minutes before closing)": "最后点单（打烊前分钟数）",
  "Last published": "最近发布",
  "Last request: {action}": "最近请求：{action}",
  "Last saved": "最近保存",
  "Last used": "最近使用",
  "Latest change: ": "最近更改：",
  "Latest recorded configuration": "最近记录的配置",
  "Least in total": "最少总数",
  "Leave a price empty to leave that size out of this book.": "价格留空则此价目表不包括该规格。",
  "Leave weekly hours unconfigured": "不设置每周营业时间",
  "Legacy combined permissions are added automatically when every permission they cover is selected.":
    "选中某项旧版组合权限所涵盖的全部权限时，会自动加上该组合权限。",
  "Less in stock than open orders need": "库存少于未完成订单所需",
  "Limits saved earlier": "之前保存的限制",
  "Line cost: ${cents}": "本行成本：${cents}",
  "Line {value}": "第 {value} 行",
  Lines: "明细",
  "Linked order · order number not shown": "已关联订单 · 不显示单号",
  "Linked · elapsed time unavailable": "已关联 · 开台时长不可用",
  "Linked · open {elapsedMinutes}": "已关联 · 已开台 {elapsedMinutes}",
  "Live gate": "上线门槛",
  "Load eligible employees": "加载符合条件的员工",
  "Load eligible employees to select another person.": "加载符合条件的员工以选择其他人。",
  "Load more": "加载更多",
  "Load next page": "加载下一页",
  "Load older changes": "加载更早的修改",
  Loading: "正在加载",
  "Loading Store configuration…": "正在加载门店配置…",
  "Loading Store staff…": "正在加载门店员工…",
  "Loading Task Inbox": "正在加载任务收件箱",
  "Loading allergens…": "正在加载过敏原…",
  "Loading authorized Store configuration…": "正在加载已授权的门店配置…",
  "Loading authorized operational summaries…": "正在加载授权的运营汇总…",
  "Loading authorized role metadata…": "正在加载已授权的角色信息…",
  "Loading earlier changes…": "正在加载以前的修改…",
  "Loading dashboard": "正在加载看板",
  "Loading exceptions": "正在加载异常",
  "Loading inventory items…": "正在加载库存品项…",
  "Loading item availability…": "正在加载商品供应…",
  "Loading menus…": "正在加载菜单…",
  "Loading older resolved exceptions…": "正在加载较早的已解决异常…",
  "Loading option prices…": "正在加载选项价格…",
  "Loading option recipes…": "正在加载选项配方…",
  "Loading options…": "正在加载选项…",
  "Loading order": "正在加载订单",
  "Loading orders": "正在加载订单",
  "Loading participants…": "正在加载参与者…",
  "Loading payment methods…": "正在加载付款方式…",
  "Loading pickups…": "正在加载取餐…",
  "Loading prices…": "正在加载价格…",
  "Loading products…": "正在加载商品…",
  "Loading published receipt template…": "正在加载已发布的收据模板…",
  "Loading receipt and privacy details…": "正在加载收据和隐私信息…",
  "Loading receiving…": "正在加载收货…",
  "Loading recipes…": "正在加载配方…",
  "Loading refunds": "正在加载退款",
  "Loading roles": "正在加载角色",
  "Loading service status…": "正在加载服务状态…",
  "Loading serving progress…": "正在加载上桌进度…",
  "Loading shared tablets and PINs…": "正在加载共享平板和 PIN…",
  "Loading staff": "正在加载员工",
  "Loading staff…": "正在加载员工…",
  "Loading stock counts…": "正在加载盘点…",
  "Loading stock locations…": "正在加载库位…",
  "Loading tables…": "正在加载桌台…",
  "Loading tax classification choices…": "正在加载税类选项…",
  "Loading tax classifications…": "正在加载税类…",
  "Loading tax review…": "正在加载税务核对…",
  "Loading receipt draft…": "正在加载收据草稿…",
  "Loading the authorized Task queue for this Store…": "正在加载本门店已授权的任务队列…",
  "Loading the kitchen queue…": "正在加载厨房队列…",
  "Loading the menu": "正在加载菜单",
  "Loading the name and phone on the order…": "正在加载订单上的名字和手机号…",
  "Loading the opening count…": "正在加载期初盘点…",
  "Loading the store name and contact details…": "正在加载门店名称和联系方式…",
  "Loading this page…": "正在加载此页面…",
  "Loading waste…": "正在加载报损…",
  "Loading what the store sells now…": "正在加载门店当前在售的商品…",
  "Loading workspace": "正在加载工作台",
  "Loading your PIN details…": "正在加载你的 PIN 信息…",
  "Loading {label}…": "正在加载{label}…",
  "Loading…": "正在加载…",
  Location: "库位",
  "Locked until {lockedUntil}": "锁定至 {lockedUntil}",
  "Loss %": "损耗 %",
  Lot: "批号",
  "Lot / expiry": "批号 / 效期",
  "Lot and expiry required (FEFO)": "需要批号和效期（先到期先出）",
  "Lot code": "批号",
  "Lot code{value}": "批号{value}",
  "Lot optional": "批号可选",
  "Lot required": "需要批号",
  "Lots and expiry": "批号和效期",
  "Made wrong": "做错了",
  "Main location code": "主库位代码",
  "Main location name": "主库位名称",
  "Make default": "设为默认",
  "Make {name} the default": "将{name}设为默认",
  "Makes the product and every size not yet selling available to price and to place on menus. Customers see it once it is on a published menu with a price.":
    "让商品及其所有尚未售卖的规格可以定价并放入菜单。上架到已发布且有价格的菜单后，顾客才能看到。",
  "Manage Brand-level configuration": "管理品牌层级配置",
  "Manage digital receipt templates": "管理电子收据模板",
  "Manage production batches": "管理生产批次",
  "Manage promotions": "管理促销",
  "Manager override required": "需要店长授权",
  Manitoba: "曼尼托巴省",
  "Manufacturer statement": "生产商声明",
  "Mark a table unavailable while it can't be seated.": "桌台暂时不能安排入座时，请标记为不可用。",
  "Mark an item sold out": "标记商品售罄",
  "Mark an item sold out for the rest of today and back in stock":
    "将商品标记为今天余下时间售罄以及恢复库存",
  "Mark an order fulfilled": "将订单标记为已完成",
  "Mark not collected": "标记未取餐",
  "Mark ready": "标记做好",
  "Mark table available": "标记桌台可用",
  "Mark table unavailable": "标记桌台不可用",
  "Mark {length} served": "标记 {length} 项已上桌",
  "Mark {length} served for {where}?": "将{where}的 {length} 项标记为已上桌？",
  "Marking served…": "正在标记上桌…",
  "Marking {length} served. This can take a little while for a full table.":
    "正在标记 {length} 项上桌。整桌可能需要一点时间。",
  "Match every item to the order ticket before handing it over.":
    "交付前请将每件商品与订单票据逐一核对。",
  Matched: "已匹配",
  "Matches the day-end settlement: Net taken {netMinor}, all payment methods together.":
    "与日结一致：所有付款方式合计净实收 {netMinor}。",
  "Matches the payment provider": "与支付方一致",
  "May contain (cross-contact)": "可能含有（交叉接触）",
  "May contain {value}": "可能含有{value}",
  "May contain: {value}": "可能含有：{value}",
  "Membership {membershipStatus} · Store assignment {storeAssignmentStatus}":
    "成员状态 {membershipStatus} · 门店分配 {storeAssignmentStatus}",
  Menu: "菜单",
  "Menu Manager": "菜单经理",
  "Menu categories": "菜单分类",
  "Menu name": "菜单名称",
  "Menu saved.": "菜单已保存。",
  "Menu · Brand": "菜单 · 品牌",
  Menus: "菜单",
  "Menus are unavailable": "菜单暂不可用",
  "Menu{value}": "菜单{value}",
  "Metric {version}": "指标 {version}",
  Milk: "奶类",
  "Missing prices": "缺少价格",
  Modifiers: "附加选项",
  "Modifiers may add allergens": "附加选项可能带来过敏原",
  "Allergens changed since this menu was listed. Check with the manager.":
    "菜单上架后过敏原有变化，请先和经理确认。",
  "Moncton, New Brunswick": "蒙克顿，新不伦瑞克省",
  Monday: "星期一",
  "More information needed": "需要更多信息",
  "More than two minutes have passed since it was marked done. Choose another reason to remake it.":
    "标记完成已超过两分钟。请选择其他原因来重做。",
  "Most in total (empty for no limit)": "最多总数（不限则留空）",
  "Most of one option": "单个选项最多",
  "Move section up": "上移分区",
  "Move {skuReference} down": "下移{skuReference}",
  "Move {skuReference} up": "上移{skuReference}",
  "My PIN": "我的 PIN",
  Name: "名称",
  "Name and contact shown to customers": "向顾客显示的名称和联系方式",
  "Name on the order": "订单上的名字",
  "Name or code": "名称或代码",
  "Name the choice, say how customers choose, and list the options.":
    "为这项选择命名，说明顾客如何选择，并列出选项。",
  "Name the product, choose its tax class and list the sizes a customer can order.":
    "为商品命名，选择税类，并列出顾客可以点的规格。",
  "Needs allergen review": "需要核对过敏原",
  "Needs attention: ": "需要处理：",
  "Needs review": "需要审核",
  "Needs to verify again before approval": "批准前需重新验证",
  Net: "净额",
  "Net after refunds": "扣除退款后净额",
  "Net captured sales": "净收款销售额",
  "Net collected": "净收款",
  "Net sales": "净销售额",
  "Net sales after refunds": "扣除退款后的净销售额",
  "Net tips": "小费净额",
  New: "新",
  "New Brunswick": "新不伦瑞克省",
  "New PIN": "新 PIN",
  "New counter order": "新建柜台订单",
  "New custom role": "新建自定义角色",
  "New description": "新描述",
  "New inventory item": "新建库存品项",
  "New items start Inactive. Activate an item when it is ready to use.":
    "新品项默认为未启用。品项可以使用时再启用。",
  "New on the menu": "菜单新增",
  "New option set": "新建选项组",
  "New order host": "新的订单主持人",
  "New photo": "新照片",
  "New price": "新价格",
  "New price book": "新建价目表",
  "New price of {label} on {name}": "{label}在{name}上的新价格",
  "New product": "新建商品",
  "New recipe": "新建配方",
  "New receipt draft": "新建收据草稿",
  "Newfoundland and Labrador": "纽芬兰与拉布拉多省",
  "Next employee page": "下一页员工",
  "Next page": "下一页",
  "Next saved templates": "下一批已保存的模板",
  "Next step": "下一步",
  "More drafts": "更多草稿",
  "No PIN": "无 PIN",
  "No SKU uses this recipe yet.": "还没有 SKU 使用此配方。",
  "No Store configuration success is assumed. Review the safe error and retry when allowed.":
    "不假定门店配置已成功。请查看安全的错误信息，允许时再重试。",
  "No Task records returned on this page": "此页没有返回任务记录",
  "No Task, SLA, or source outcome is inferred from an unavailable read.":
    "不从不可用的读取中推断任何任务、SLA 或来源结果。",
  "No access": "无权限",
  "No active pauses.": "没有生效中的暂停。",
  "No active role": "没有有效角色",
  "No active role.": "没有有效角色。",
  "No active work": "没有进行中的工作",
  "No cancelled work": "没有已取消的工作",
  "Nothing to make": "没有待做的工作",
  "Nothing being made": "没有正在制作的工作",
  "Nothing held": "没有暂停的工作",
  "No kitchen work yet today": "今天还没有厨房工作",
  "No finished work": "没有已完成的工作",
  "No allergen cue": "无过敏原提示",
  "No allergen list": "无过敏原清单",
  "No allergen list is approved for the Brand. Proposed list ({jurisdictionCode}): {value}.":
    "品牌尚未批准过敏原清单。拟定清单（{jurisdictionCode}）：{value}。",
  "No answer from the system. Record again — the same payment is never counted twice.":
    "系统没有回应。请再次记录 — 同一笔付款绝不会重复计算。",
  "Send again": "再次发送",
  "Record again · {amount}": "再次记录 · {amount}",
  "No answer from the system. Send again — the same order is never created twice.":
    "系统没有回应。请再次发送 — 同一笔订单绝不会重复创建。",
  "No authorized operational projection exists.": "没有已授权的运营投影。",
  "No backup recorded yet": "尚无备份记录",
  "No cached Task data is available. Reconnect to load the authorized queue.":
    "没有可用的缓存任务数据。请重新联网以加载已授权的队列。",
  "No change to the recipe": "不更改配方",
  "No changes to items, descriptions or photos.": "商品、描述或照片没有更改。",
  "No charge without a matching order is recorded for this difference.":
    "没有为此差异记录无对应订单的扣款。",
  "No charge without a matching order is recorded for this difference. That alone does not mean the difference is resolved.":
    "没有为此差异记录无对应订单的扣款。仅凭这一点不代表差异已解决。",
  "No code sent · check in person": "未发送取餐码 · 请当面核对",
  "No code yet": "还没有码",
  "No changes have been recorded yet.": "还没有任何修改记录。",
  "No connection": "无网络连接",
  "No contact was given. Call out the order number at the counter.":
    "顾客未留联系方式。请在柜台叫号。",
  "No continuation was returned for this page.": "此页没有返回后续页。",
  "No counts yet": "还没有盘点",
  "No cue": "无提示",
  "No days.": "没有数据。",
  "No description.": "无描述。",
  "No draft saved yet": "还没有保存草稿",
  "No eligible employees on this page.": "本页没有符合条件的员工。",
  "No exception": "无异常",
  "No exception on this page matches the filters.": "本页没有符合筛选的异常。",
  "No exceptions in this view": "此视图中没有异常",
  "No exceptions match these filters": "没有符合这些筛选的异常",
  "No holidays or special hours are set. Add them in Hours & ordering.":
    '没有设置节假日或特殊营业时间。请在"营业时间与点单"中添加。',
  "No inventory items": "没有库存品项",
  "No item matches.": "没有匹配的品项。",
  "No items": "没有商品",
  "No items are sold at this Store right now.": "本门店目前没有在售的商品。",
  "No items sold or refunded in this period.": "这段时间没有售出或退款的商品。",
  "No items yet": "还没有商品",
  "No kitchen steps for this item on this screen": "此屏幕上这件商品没有厨房步骤",
  "No lot tracking": "不跟踪批号",
  "No matching Stores": "没有匹配的门店",
  "No matching order": "没有对应的订单",
  "No matching pickups": "没有匹配的取餐",
  "No matching roles": "没有匹配的角色",
  "No matching work": "没有匹配的工作",
  "No member is assigned to this Store.": "本门店没有分配任何成员。",
  "No menu allergens declared": "菜单未申报过敏原",
  "No one has set a PIN for this store yet.": "本店还没有人设置 PIN。",
  "No operational activity": "没有运营活动",
  "No option sets yet": "还没有选项组",
  "No options on products": "商品上没有选项",
  "No options on this product.": "这件商品没有选项。",
  "No order is linked to this payment difference. Review it with the payment provider's records.":
    "这笔付款差异没有关联订单。请对照支付方的记录核查。",
  "No order limits": "不限制订单",
  "No order or payment of this store matches this charge. Refund it in full to the card it came from. Another manager must approve before it is sent.":
    "本店没有任何订单或付款与这笔扣款对应。请全额退回到扣款的卡。发送前需另一位店长批准。",
  "No orders in this period.": "这段时间没有订单。",
  "No orders match these filters": "没有符合这些筛选条件的订单",
  "No orders on this page": "本页没有订单",
  "No orders waiting today": "今天没有等待中的订单",
  "No orders were returned for this page.": "此页没有返回订单。",
  "No other active participants are available. Ask the guest to join this table first.":
    "没有其他在桌的参与者。请先让顾客加入这张桌台。",
  "No payment checks in this day yet.": "这一天还没有付款核对。",
  "No payment recorded": "未记录付款",
  "No payments in this period.": "这段时间没有付款。",
  "No pending change.": "没有待处理的更改。",
  "No pending change. Customers see the published hours.":
    "没有待处理的更改。顾客看到的是已发布的营业时间。",
  "No phone on the order": "订单上没有手机号",
  "No photo": "无照片",
  "No photo.": "无照片。",
  "No photo. A clear photo helps customers choose. JPEG, PNG or WebP, up to 10 MB.":
    "无照片。清晰的照片能帮助顾客选择。JPEG、PNG 或 WebP，最大 10 MB。",
  "No pickup code was sent for this order.": "这笔订单没有发送取餐码。",
  "No pickup on this page matches the filters. Clear the filters to see every pickup.":
    "本页没有符合筛选的取餐。清除筛选以查看全部取餐。",
  "No pickups waiting": "没有等待中的取餐",
  "No price": "无价格",
  "No price book is in use: customers cannot be quoted until one is used here.":
    "没有正在使用的价目表：在本店使用一个之前，无法为顾客报价。",
  "No printable code": "没有可打印的码",
  "No priority allergens": "无优先过敏原",
  "No product yet": "还没有商品",
  "No products yet": "还没有商品",
  "No special dates or holidays coming up.": "接下来没有特殊日期或节假日。",
  "No published hours yet.": "还没有已发布的营业时间。",
  "No rate for {value}": "{value}没有税率",
  "No reason given": "未给出原因",
  "No receipts yet": "还没有收货记录",
  "No recipes yet": "还没有配方",
  "No refund at this store is waiting for approval.": "本店没有等待批准的退款。",
  "No saved style yet.": "还没有已保存的样式。",
  "No saved view, export, or schedule was created.": "未创建任何已保存视图、导出或计划。",
  "No selected modifiers": "未选附加选项",
  "No service intervals on this day.": "这一天没有服务时段。",
  "No settlement records for this day": "这一天没有结算记录",
  "No source facts match this exact authorized scope and filter snapshot.":
    "没有符合此授权范围和筛选快照的源数据。",
  "No special dates selected.": "未选择特殊日期。",
  "No staff": "没有员工",
  "No staff at this store yet.": "本店还没有员工。",
  "No table QR code. Ask a manager to print one.": "没有桌台二维码。请店长打印一个。",
  "No tables": "没有桌台",
  "No tables are available in this Store.": "本门店没有可用的桌台。",
  "No tables have been loaded.": "尚未加载任何桌台。",
  "No tables match the current filters.": "没有符合当前筛选的桌台。",
  "No tables open": "没有开着的桌台",
  "No tablets are set up yet.": "还没有设置平板。",
  "No tax class": "无税类",
  "No tax class is in effect.": "没有生效中的税类。",
  "No tax class yet: {value}. These products cannot be sold until each names one.":
    "还没有税类：{value}。在各自指定税类之前，这些商品不能售卖。",
  "No tax classification (tips are not taxed)": "无税类（小费不征税）",
  "No tax classifications are set up for this Brand yet, so a service charge or delivery fee cannot be turned on here. Leave them as Not set or Off; tips can still be turned on, and you can save the rest of this setup.":
    '此品牌还没有设置税类，因此这里不能开启服务费或配送费。请将它们保持为"未设置"或"关"；小费仍可开启，你也可以保存此设置的其余部分。',
  "No tax classifications are set up for this Brand yet.": "此品牌还没有设置税类。",
  "No tax classifications yet.{value}": "还没有税类。{value}",
  "No tax configuration in effect": "没有生效中的税务配置",
  "No ticket matches these filters. Remakes are shown above whatever the filters. Clear the filters to see all work.":
    "没有符合这些筛选的票据。重做不受筛选影响，显示在上方。清除筛选以查看全部工作。",
  "No tip": "不加小费",
  "No tips in this period.": "这段时间没有小费。",
  "No transaction facts or zero values are inferred.": "不推断任何交易数据或零值。",
  "No waste records": "没有报损记录",
  "Nobody has paid for this round. Cancelling it means it never goes to the kitchen, its items go back to stock and the guest can't pay for it any more. Nobody is charged.":
    "没有人为这一轮付款。取消后它不会发送到厨房，商品退回库存，顾客也不能再为它付款。不会向任何人收费。",
  "Non-alcoholic beverage": "非酒精饮品",
  "Non-food supply": "非食品物料",
  NonFoodSupply: "非食品物料",
  None: "无",
  "None offered": "未提供任何选项",
  "None overdue": "没有逾期",
  "None recorded": "没有记录",
  "None waiting to be closed": "没有等待关台的",
  "None yet": "暂无",
  "None yet.": "暂无。",
  "Northwest Territories": "西北地区",
  "Not accepted": "未接单",
  "Not accepted before its preparation slot expired.": "在制作时段过期前未接单。",
  "Not applicable": "不适用",
  "Not available": "不可用",
  "Not available here": "此处不可用",
  "Not charged: cancel round {roundNumber}": "未扣款：取消第 {roundNumber} 轮",
  "Not checked against the payment provider yet": "尚未与支付方核对",
  "Not checked yet": "尚未核对",
  "Not chosen yet": "尚未选择",
  "Not claimed": "未认领",
  "Not collected": "未取餐",
  "Not configured": "未配置",
  "Not configured.": "未配置。",
  "Not covered by this Store's tax configuration": "不在本门店的税务配置范围内",
  "Not created": "未创建",
  "Not decided yet": "尚未决定",
  "Not declared": "未申报",
  "Not done": "未完成",
  "Not eligible for a refund": "不符合退款条件",
  "Not in the Paid online and Refunded totals above, which are the store's own orders. The provider statement check counts them on the store's side.":
    '不包括在上面的"在线付款"和"已退款"合计中（那些是门店自己的订单）。支付方对账单核对会在门店一侧计入它们。',
  "Not included in the online totals above or in the payment provider reconciliation.":
    "不包括在上面的线上合计中，也不包括在支付方对账中。",
  "Code not known yet · check in person": "还不知道取餐码情况 · 请当面核对",
  "Not made — order abandoned": "未制作 — 订单已放弃",
  "Not making changes after all? Go back to the published menu.":
    "不打算修改了？返回已发布的菜单。",
  "Not offered at this Store": "本门店不提供",
  "Not offered at this Store yet — customers here don't see it":
    "本门店尚未提供 — 这里的顾客看不到",
  "Not offered here (stopped)": "本门店不提供（已停止）",
  "Not on the list? Sign in with your account and choose “My PIN” to set one.":
    '名单上没有你？请用你的账号登录并选择"我的 PIN"来设置。',
  "Not paid in time · being cancelled automatically": "未按时付款 · 正在自动取消",
  "Not paid.": "未付款。",
  "Not paid yet: take payment on the card machine or in cash, then record it below (or from Counter order).":
    "尚未付款：请用刷卡机或现金收款，然后在下方记录（或在“柜台点单”记录）。",
  "Not paid · cancelled automatically at {at}{soon} unless paid":
    "未付款 · 若未付款将于 {at}{soon} 自动取消",
  "Not present": "不含",
  "Not published before: customers see all of this for the first time.":
    "之前未发布过：顾客会第一次看到全部内容。",
  "Not ready yet — marked done by mistake": "还没做好 — 误标记为完成",
  "Not recorded": "未记录",
  "Not requested": "未请求",
  "Not saved": "未保存",
  "Not selling yet": "尚未售卖",
  "Not set": "未设置",
  "Not set up": "未设置",
  "Not set yet": "尚未设置",
  "Not set yet (step {step}, {name})": "尚未设置（第 {step} 步，{name}）",
  "Not set yet (use the live Store's settings below)": "尚未设置（使用下方当前门店的设置）",
  "Not set — customers cannot choose it": "未设置 — 顾客不能选择",
  "Not compared with the payment provider yet. This business day closed {duration} ago and its day-end check has not run. BOP support has been told; the figures above are not affected.":
    "还没有和支付方核对。这个营业日已结束 {duration}，日结核对还没有运行。已通知 BOP 技术支持；上面的数字不受影响。",
  "Not compared with the payment provider yet. This business day closed {duration} ago and its day-end check has not run. It runs by itself once it is fixed; the figures above are not affected.":
    "还没有和支付方核对。这个营业日已结束 {duration}，日结核对还没有运行。修好后会自动补做；上面的数字不受影响。",
  "Not compared with the payment provider. Day-end checks for this Store started after this business day, so this day is not compared; the figures above are not affected.":
    "没有和支付方核对。本店的日结核对在这个营业日之后才开始，这一天不做核对；上面的数字不受影响。",
  "Not settled yet. The settlement run for this day has not completed.":
    "尚未结算。这一天的结算运行尚未完成。",
  "Not started": "未开始",
  "Not stock tracked": "不跟踪库存",
  "Not submitted": "未提交",
  "Not taxed at this Store": "本店不征税",
  "Not tracked": "不跟踪",
  "Not used yet": "尚未使用",
  "Not voided": "未作废",
  "Not yet": "暂不",
  "Not {name}? Choose someone else": "不是{name}？请选择其他人",
  NotStarted: "未开始",
  "Note (optional)": "备注（可选）",
  "Note for the kitchen (optional)": "给厨房的备注（可选）",
  "Note from {value}": "{value}的备注",
  "Note:": "备注：",
  "Note: {customerNote}": "备注：{customerNote}",
  "Note: {note}": "备注：{note}",
  "Note{value}": "备注{value}",
  "Nothing changed — customers already see these details.": "没有变化 — 顾客已经看到这些信息。",
  "Nothing changed — these details are already saved.": "没有变化 — 这些信息已经保存。",
  "Nothing changed — these opening hours and closures are already saved.":
    "没有变化 — 这些营业时间和停业日已经保存。",
  "Nothing changed. Check the connection and try again.": "没有任何更改。请检查网络后重试。",
  "Nothing changed. Try again.": "没有任何更改。请重试。",
  "Nothing from today for order or table “{orderSearch}”. {earlierElsewhere}: see Needs attention above.":
    "今天没有单号或桌台为“{orderSearch}”的订单。{earlierElsewhere}：见上方“需要处理”。",
  "Nothing from today is waiting. Earlier days' tickets are under Needs attention above.":
    "今天没有等待中的票据。较早营业日的票据在上方“需要处理”中。",
  "Nothing is assumed. Refresh before trying again.": "不做任何假定。重试前请先刷新。",
  "Nothing is in stock in this Store to record as waste.": "本门店没有可记录报损的库存。",
  "Nothing is left to refund on this order. Close to refresh it.":
    "这笔订单已没有可退金额。关闭以刷新。",
  "Nothing is on the menu right now. Check the menu's hours and items on the Menus page.":
    "目前菜单上没有商品。请在菜单页检查菜单的时段和商品。",
  "Nothing is recorded as used. Stock held for this order stays held until the order is cancelled in Orders.":
    "没有记录任何使用。为这笔订单占用的库存会一直保留，直到在订单页取消订单。",
  "Nothing is waiting for pickup right now. Ready orders show here as soon as the kitchen marks them ready.":
    "目前没有等待取餐的订单。厨房标记做好后，订单会立即显示在这里。",
  "Nothing is waiting or handed over on this page. Ready orders show here as soon as the kitchen marks them ready.":
    "本页没有等待中或已交付的订单。厨房标记做好后，订单会立即显示在这里。",
  "Nothing matches these filters. Clear the filters to see all work.":
    "没有符合这些筛选的工作。清除筛选以查看全部工作。",
  "Nothing on the board for order or table “{orderSearch}”. Clear the search to see the whole queue.":
    '看板上没有单号或桌台为"{orderSearch}"的内容。清除搜索以查看整个队列。',
  "Nothing on this ticket is still open. The board has been refreshed.":
    "这张票据上已没有未完成的内容。看板已刷新。",
  "Nothing published yet": "尚未发布",
  "Nothing to approve": "没有待批准的内容",
  "Nothing cancelled today.": "今天没有取消的。",
  "Nothing finished in the last 2 hours.": "最近两小时内没有完成的菜品。",
  "Nothing finished yet today.": "今天还没有完成的。",
  "Nothing is being made right now.": "目前没有正在制作的。",
  "Nothing is held right now.": "目前没有暂停的工作。",
  "Nothing to make right now.": "目前没有需要制作的。",
  "Nothing to show.": "没有可显示的内容。",
  "Nothing waiting for collection": "没有等待取餐的",
  "Nothing was marked served. This table has changed; check serving progress and try again.":
    "未标记任何上桌。这张桌台已变更；请检查上桌进度后重试。",
  "Nothing was marked served. Your access may have changed; check serving progress and try again.":
    "未标记任何上桌。你的权限可能已变更；请检查上桌进度后重试。",
  "Nothing was released: the kitchen started this order. Mark it done on the kitchen board.":
    "未释放任何配料：厨房已开始制作这笔订单。请在厨房看板上标记完成。",
  "Nothing was released: this order changed. The list is refreshed.":
    "未释放任何配料：这笔订单已变更。列表已刷新。",
  "Nothing was thrown away, so the first dish's waste record is reversed and its ingredients go back to stock.":
    "没有丢弃任何东西，因此撤销第一份的损耗记录，配料退回库存。",
  "Nova Scotia": "新斯科舍省",
  Nunavut: "努纳武特地区",
  "Oat milk": "燕麦奶",
  Off: "关",
  "Off. Refunds that need approval are approved by a second owner or finance member.":
    "关闭。需要批准的退款由第二位店主或财务人员批准。",
  "Offer at this Store": "在本店提供",
  "Offer {value}": "提供{value}",
  "Offer {value} at this Store now": "现在在本店提供{value}",
  Offered: "提供",
  "Offered here": "本门店提供",
  "Offered here for some order types": "部分订单类型在本门店提供",
  "Offered here, sold out right now": "本门店提供，目前售罄",
  Offline: "离线",
  "Offline read-only": "离线只读",
  "Offline read-only.": "离线只读。",
  "Offline read-only. Reconnect before changing service.": "离线只读。更改服务前请重新联网。",
  "Offline — follow-up is read-only.": "已离线 — 跟进为只读。",
  "Offline — reconciliation is read-only.": "已离线 — 对账为只读。",
  "Offline. Check your connection and refresh.": "已离线。请检查网络后刷新。",
  "Offline. Nothing was confirmed; retry sends the same request again.":
    "已离线。未确认任何操作；重试会再次发送同一请求。",
  "Offline. The change was not confirmed; retry sends the same request again.":
    "已离线。更改未确认；重试会再次发送同一请求。",
  "Offline. The receipt was not confirmed; retry sends the same request again.":
    "已离线。收货未确认；重试会再次发送同一请求。",
  "Offline. Your change was not confirmed; retry sends the same request again.":
    "已离线。你的更改未确认；重试会再次发送同一请求。",
  "Offline. What you typed here is kept. The current Store settings are read again when the connection is back.":
    "已离线。你在这里输入的内容会保留，网络恢复后会自动重新读取当前门店设置。",
  "Older resolved exceptions could not be loaded. Try again.": "无法加载较早的已解决异常。请重试。",
  On: "开",
  "On a shared store tablet a manager has set up, switch to yourself with your PIN.":
    "在设置好的平板上，用 PIN 换人。",
  "On a shared tablet, staff switch to themselves with their own 6-digit PIN instead of signing in each time. Refunds, price and staff changes still need a full sign-in or the authenticator code.":
    "在共享平板上，员工用自己的 6 位 PIN 换成自己，不必每次都登录。退款、价格和员工更改仍需要完整登录或验证器验证码。",
  "On and in effect. You are the only person who can approve refunds at this store, so you may approve your own after confirming it is you.":
    "开启并生效。你是本店唯一可以批准退款的人，确认身份后可以批准自己的退款。",
  "Search dishes (Chinese or English)": "搜索菜品（中文或英文）",
  "Often ordered": "常点",
  "No dish matches “{query}”.": "没有找到“{query}”。",
  "Change {name}": "修改{name}",
  "Table settings": "桌台设置",
  "{hours} h": "{hours} 小时",
  "Only opens the kitchen, not orders, refunds or settings.": "只开厨房，不含订单、退款和设置。",
  "On this Store's menu": "在本店菜单上",
  "On {value}.": "用于{value}。",
  "On, but not in effect. {named} also {value} refund approval at this store, so a second person is required.":
    "开启，但未生效。{named}也{value}本店的退款批准权限，因此需要第二个人批准。",
  "On, but it has no effect for you. You don't hold refund approval at this store.":
    "开启，但对你无效。你没有本店的退款批准权限。",
  "One less {name}": "{name}减一份",
  "One more {name}": "{name}加一份",
  Online: "线上",
  "Online (card)": "线上（刷卡）",
  "Online or table QR code": "线上或桌台二维码",
  "Only a draft that is not in review, of a menu that has been published, can be discarded. Refresh and check again.":
    "只有已发布菜单的、不在审核中的草稿才能放弃。请刷新后再核对。",
  "Only a manager can cancel it, here or on the Orders page.": "只有店长可以取消，在此或在订单页。",
  "Only a manager can close an earlier day's ticket.": "只有店长可以关闭较早营业日的票据。",
  "Only a published price book can be used at a Store.": "只有已发布的价目表才能在门店使用。",
  "Your role can't cancel a round; only a manager or the owner can. Ask one of them, or sign in as a staff member who can.":
    "你的角色不能取消轮次，只有店长或店主可以。请找他们，或换有权限的员工登录。",
  "Only a store manager or owner can check this refund.": "只有店长或店主可以查看这笔退款。",
  "Only a store manager or owner can record this refund. Ask them to record it after refunding on the card machine.":
    "只有店长或店主可以记录这笔退款。请他们在刷卡机上退款后在此记录。",
  "Only a store manager or owner can refund this order.": "只有店长或店主可以为这笔订单退款。",
  "Only a store manager or owner can release stock held by an order.":
    "只有店长或店主可以释放订单占用的库存。",
  "Only a submitted or published version can be revised; keep editing this one.":
    "只有已提交或已发布的版本才能修订；请继续编辑此版本。",
  "Only an owner or finance member who did not ask for this refund can approve it.":
    "只有未提出此退款申请的店主或财务人员可以批准。",
  "Only an owner or finance member who didn't ask for this refund can approve it.":
    "只有未提出此退款申请的店主或财务人员可以批准。",
  "Only an owner or finance member who didn't ask for this refund can decline it.":
    "只有未提出此退款申请的店主或财务人员可以拒绝。",
  "Only before the kitchen marks it started.": "只能在厨房标记开始前取消。",
  "Only in this Store (other Stores keep the Brand recipe)": "仅限本门店（其他门店仍使用品牌配方）",
  "Only items the kitchen has not marked started. The customer is refunded for the cancelled items, their tax and their share of any tip; the rest of the order continues.":
    "只限厨房还没标记开始的商品。顾客会获得所取消商品、其税款以及相应小费份额的退款；订单其余部分继续。",
  "Only one option can be the default when customers choose one.":
    "顾客只能选一项时，只能有一个默认选项。",
  "Only recorded milestones are shown.": "只显示已记录的节点。",
  "Only records waiting for review": "只看等待审核的记录",
  "Only the Brand Owner can add or change tax classifications.": "只有品牌店主可以添加或更改税类。",
  "Only the Owner can change Store setup. You can see the details customers and receipts use below.":
    "只有店主可以更改门店设置。你可以在下方查看顾客和收据使用的信息。",
  "Only the Owner can change these details.": "只有店主可以更改这些信息。",
  "Only the Owner can change these details. Sign in again if your session ended.":
    "只有店主可以更改这些信息。如果你的登录已结束，请重新登录。",
  "Only the brand owner can change this setting. Sign in again if your session ended.":
    "只有品牌所有者可以更改此设置。如果你的登录已结束，请重新登录。",
  "Only the person who made this change can check it or send it for approval. Ask them to, or, if you are an Owner, approve or decline it.":
    "只有提出此更改的人可以核对或提交审批。请让他们处理；如果你是店主，可以批准或拒绝。",
  "Only the person who made this configuration can check it or send it for approval, so nothing was recorded. Recover the request; ask them to, or approve or decline it.":
    "只有提出此配置的人可以核对或提交审批，因此没有记录任何内容。请恢复请求；让他们处理，或批准或拒绝。",
  "Only the person who made this configuration can check it or send it for approval. Ask them to, or approve or decline it.":
    "只有提出此配置的人可以核对或提交审批。请让他们处理，或批准或拒绝。",
  "Only this round is cancelled; the rest of the table's order continues.":
    "只取消这一轮；该桌订单的其余部分继续。",
  "Only {available} is not held for open orders — recording more leaves those orders short; receive stock or recount.":
    "只有 {available} 未被未完成订单占用 — 记录更多会导致这些订单短缺；请收货或重新盘点。",
  "Only {left} {name} can be made with the rest of this order (other items use the same ingredients). Lower {name2} to {left2} or change the other items, then send again. Nothing was sent or charged.":
    "结合此订单的其他商品，{name}只能做 {left} 份（其他商品使用相同配料）。请把{name2}减到 {left2} 份或更改其他商品，再重新发送。未发送任何内容，也未收费。",
  "Only {left} {name} left, {ordered} in this order. Remove {name2} and add {left2} back, then send again. Nothing was sent or charged.":
    "{name}只剩 {left} 份，此订单中有 {ordered} 份。请移除{name2}后加回 {left2} 份，再重新发送。未发送任何内容，也未收费。",
  "Only {who} can check it or send it for approval. ": "只有{who}可以核对或提交审批。",
  Ontario: "安大略省",
  Open: "未解决",
  "Open Orders": "打开订单页",
  "Open Settlement": "打开结算",
  "Open Settlement for {day}": "打开 {day} 的结算",
  "Open authorized source facts": "打开已授权的源数据",
  "Open detail": "打开详情",
  "Open exceptions": "未解决的异常",
  "Open for a long time — if the guests have left, ask a manager or the owner to close the table.":
    "开台时间较长 — 如果顾客已离开，请店长或店主关台。",
  "Open for a long time — if the guests have left, select the table and close it.":
    "开台时间较长 — 如果顾客已离开，请选中桌台并关台。",
  "Open it and print at 100% scale.": "打开后按 100% 比例打印。",
  "Open less than a minute": "已开不到一分钟",
  "Open order": "打开订单",
  "Open orders": "未完成的订单",
  "Open setup": "打开设置",
  "Open source": "打开来源",
  "Open tables": "开着的桌台",
  "Open the payment to check its answer": "打开付款查看其回复",
  "Open the table from the Tables page to take its order.": "请从桌台页打开这张桌台为其点单。",
  "Open this table's order": "打开这张桌台的订单",
  "Open your authenticator app and enter the six-digit code shown for this store. Codes change every 30 seconds. After you verify, approvals and refunds can go ahead for 15 minutes.":
    "打开你的验证器应用，输入本店显示的六位验证码。验证码每 30 秒变化一次。验证后，15 分钟内可以进行审批和退款。",
  "Open your authenticator app and enter the six-digit code shown for this store. Codes change every 30 seconds. After you verify, refunds, price changes and staff changes can go ahead on this PIN sign-in until the time shown.":
    "打开你的身份验证器应用，输入这家门店显示的六位验证码。验证码每 30 秒更新一次。验证后，在显示的时间之前，这次 PIN 登录可以进行退款、改价和员工变更。",
  "Open {days} {value}": "已开 {days} 天",
  "Open {minutes} min": "已开 {minutes} 分钟",
  "Open {open} {value} a week": "每周营业 {open} {value}",
  "Open {open} · fulfilled {fulfilled} · rejected {rejected} · cancelled {cancelled}":
    "未完成 {open} · 已完成 {fulfilled} · 已拒绝 {rejected} · 已取消 {cancelled}",
  "Open {value} h {value2} min": "已开 {value} 小时 {value2} 分钟",
  "Opened by mistake": "误开",
  "Opened {openedOn} · ordered again {listedOn}": "{openedOn} 开 · {listedOn} 再次点单",
  "Opening and closing": "开店与打烊",
  "Opening count": "期初盘点",
  "Opening count is unavailable": "期初盘点暂不可用",
  "Opening count · being counted": "期初盘点 · 盘点中",
  "Opening count · cancelled": "期初盘点 · 已取消",
  "Opening count · posted": "期初盘点 · 已过账",
  "Opening count · waiting to be posted": "期初盘点 · 等待过账",
  "Opening hours are complete.": "营业时间已完整。",
  "Opening hours change": "营业时间更改",
  "Opening hours need at least one opening period, and each period may only use service modes this Store offers. Check the services and the opening hours.":
    "营业时间至少需要一个营业时段，且每个时段只能使用本店提供的服务方式。请检查服务方式和营业时间。",
  "Opening hours: {value}": "营业时间：{value}",
  "Opening stock count": "期初库存盘点",
  "Opening stock posted": "期初库存已过账",
  "Opens a copy to edit; it must be submitted for review and published again.":
    "打开一个副本进行编辑；它必须重新提交审核并发布。",
  "Operate workflow transitions": "执行流程状态变更",
  "Operating hours draft": "营业时间草稿",
  "Operational Dashboard unavailable": "运营看板暂不可用",
  "Operational dashboard": "运营看板",
  "Operational dashboard filters": "运营看板筛选",
  "Operational metrics": "运营指标",
  "Operational reporting is unavailable for this Store.": "此门店暂不提供运营报表。",
  Operations: "运营",
  "Checked. This case closes on its own within a few minutes.":
    "已记下核对结果。这条会在几分钟内自动关闭。",
  Option: "选项",
  "Option names must differ.": "选项名称不能重复。",
  "Option prices": "选项价格",
  "Option prices are unavailable": "选项价格暂不可用",
  "Option prices · Brand": "选项价格 · 品牌",
  "Option recipes": "选项配方",
  "Option recipes are unavailable": "选项配方暂不可用",
  "Option recipes · Brand": "选项配方 · 品牌",
  "Option set": "选项组",
  "Option sets": "选项组",
  "Option sets are unavailable": "选项组暂不可用",
  "Option {value} Chinese name": "选项 {value} 中文名称",
  "Option {value} name": "选项 {value} 名称",
  Options: "选项",
  "Options from {name} on this product": "此商品上来自{name}的选项",
  "Options offered": "提供的选项",
  "Options · Brand": "选项 · 品牌",
  Order: "订单",
  "Order (steps with the same number may run in parallel)": "顺序（编号相同的步骤可同时进行）",
  "Order Queue unavailable": "订单队列暂不可用",
  "Order acceptance could not be confirmed": "接单未能确认",
  "Order cancellation refund": "订单取消退款",
  "Refund not given yet": "退款尚未退还",
  "Round {sequence} refund on its way": "第 {sequence} 轮退款退回中",
  "Round {sequence} not refunded yet": "第 {sequence} 轮尚未退款",
  "Items refund on its way": "商品退款退回中",
  "Order cancelled elsewhere": "订单已在别处取消",
  "Order cancelled. The customer's refund has started.": "订单已取消。顾客的退款已开始。",
  "Order closure could not be confirmed": "订单关闭未能确认",
  "Order details unavailable": "订单详情暂不可用",
  "Order for guests who can't or won't use their phone, or enter a paper order after an outage. It joins this table's order.":
    "为不能或不想用手机的顾客点单，或在停电/断网后录入纸质订单。它会并入这张桌台的订单。",
  "Order host": "订单主持人",
  "Order item marked ready": "订单商品已标记做好",
  "Order limits": "订单限制",
  "Order not found": "未找到订单",
  "Order number": "单号",
  "Order number and last four digits of the phone": "单号和手机号后四位",
  "Order number and name on the order": "单号和订单上的名字",
  "Order number called at the counter": "在柜台叫的单号",
  "Order number or table": "单号或桌台",
  "Order numbers restart every business day.": "单号每个营业日重新开始。",
  "Order or table “{search}” has work, but the filters hide it. Clear the filters to see it.":
    '单号或桌台"{search}"有工作，但被筛选隐藏了。清除筛选以查看。',
  "Order page was closed or lost": "订单页面已关闭或丢失",
  "Order payments": "订单付款",
  "Order status": "订单状态",
  "Order total incl. tax": "订单合计（含税）",
  "Order type": "订单类型",
  "Order unavailable": "订单暂不可用",
  "Order {handedOver} handed over.": "{handedOver} 号单已交付。",
  "Order {notCollected} closed as not collected.": "{notCollected} 号单已作为未取餐关闭。",
  "Order {orderNumber}": "{orderNumber} 号单",
  "Order {orderNumber} · {amount}": "{orderNumber} 号单 · {amount}",
  "Order {orderNumber} (table {tableLabel})": "{orderNumber} 号单（桌台 {tableLabel}）",
  "Order {orderNumber} may already have been accepted. If not, it will be refunded automatically {when}.":
    "{orderNumber} 号单可能已被接单。如果没有，将于{when}自动退款。",
  "Order {orderNumber} paid": "{orderNumber} 号单已付款",
  "Order {orderNumber} was paid on the store's card machine. Refund {amount} to the customer's card on the machine first, then record it here.":
    "{orderNumber} 号单是在门店刷卡机上付款的。请先在刷卡机上向顾客的卡退回 {amount}，再在此记录。",
  "Order {orderNumber} is paid and waiting for the kitchen. It will be refunded automatically {when} unless the kitchen starts it.":
    "{orderNumber} 号单已付款，等待厨房开始制作。若厨房未开始制作，将于{when}自动退款。",
  "Order {orderNumber} is paid and waiting to be accepted. It will be refunded automatically {when} unless someone accepts it.":
    "{orderNumber} 号单已付款，等待接单。若无人接单，将于{when}自动退款。",
  "Order {orderNumber} will be refunded automatically {when} unless someone accepts it.":
    "{orderNumber} 号单若无人接单，将于{when}自动退款。",
  "Order {orderNumber} · {amountMinor}": "{orderNumber} 号单 · {amountMinor}",
  "Order {value}": "{value} 号单",
  "Order {value} has waited more than {pickupHoldMinutes} minutes and nobody collected it. Closing it removes it from the pickup queue and the order cannot be handed over afterwards.":
    "{value} 号单已等待超过 {pickupHoldMinutes} 分钟，无人取餐。关闭后它会从取餐队列中移除，之后不能再交付。",
  Orders: "订单",
  "Orders can be priced until": "订单可定价至",
  "Orders can't be taken for table": "无法为此桌台点单：",
  "Orders could not be refreshed. Check your connection and try again.":
    "订单无法刷新。请检查网络后重试。",
  "Orders could not be refreshed. Showing the last update; retrying automatically.":
    "订单无法刷新。显示的是上次更新的内容；正在自动重试。",
  "Orders for a table use its code. Ask a manager to create one on the Table QR codes page, then take the order.":
    '桌台订单使用桌台二维码。请店长在"桌台二维码"页面创建一个，然后再点单。',
  "Orders for a table use its code. Create one on":
    "桌台订单使用桌台二维码。请在以下位置创建一个：",
  "Orders unavailable": "订单暂不可用",
  "Orders, exceptions, refunds within limit, kitchen, pickup, stock and availability":
    "订单、异常、额度内退款、厨房、取餐、库存和商品供应",
  Organization: "组织",
  "Original publication receipt": "原始发布回执",
  "Original review action confirmed from history; the current review is shown separately.":
    "已从记录中确认原来的审核操作；当前审核另行显示。",
  "Original review action did not commit.": "原来的审核操作未提交。",
  "Original review submission confirmed. Approval and publication remain separate.":
    "已确认原来的审核提交。批准和发布仍需另行进行。",
  "Original save recovery": "恢复原来的保存",
  "Original submission did not commit. You may submit the saved draft again.":
    "原来的提交未提交。你可以再次提交已保存的草稿。",
  "Original template publication": "原始模板发布",
  Other: "其他",
  "Other (explain in a note)": "其他（在备注中说明）",
  "Other amount": "其他金额",
  "Other language": "其他语言",
  "Other reason": "其他原因",
  "Other time zones": "其他时区",
  "Out of service": "停用",
  Overdue: "逾期",
  "Overdue only": "仅看逾期",
  "Overrides are overlap-validated. Pausing service never changes published hours or external configuration.":
    "例外会检查重叠。暂停服务绝不会更改已发布的营业时间或外部配置。",
  Owner: "店主",
  "Owner access to this Store": "本门店的店主权限",
  "Owning source is unavailable; no zero/empty value is inferred.":
    "数据所属来源暂不可用；不推断为零或空值。",
  "PIN keypad": "PIN 键盘",
  "PIN set": "已设置 PIN",
  "PIN set on {changedAt}.": "PIN 设置于 {changedAt}。",
  "PIN sign-in": "PIN 登录",
  "PST registration number (BC, Saskatchewan or Manitoba only)":
    "PST 登记号（仅限不列颠哥伦比亚省、萨斯喀彻温省或曼尼托巴省）",
  Packages: "包装件数",
  Packaging: "包装材料",
  Paid: "已付款",
  "Paid (ours / provider)": "已付款（本店 / 支付方）",
  "Paid and sent to the kitchen.": "已付款并发送到厨房。",
  "Paid and sent to the kitchen. It shows on the table's order as entered by staff.":
    "已付款并发送到厨房。它会以员工录入的形式显示在该桌的订单中。",
  "Paid at (store time)": "付款时间（门店时间）",
  "Paid at (store time, from the paper order)": "付款时间（门店时间，以纸质订单为准）",
  "Paid but not matched to items": "已付款但未对应到商品",
  "Paid during an outage · decide": "停电/断网期间付款 · 请处理",
  "Paid during an outage · decide within {value} min": "停电/断网期间付款 · {value} 分钟内处理",
  "Paid during an outage — decide": "停电/断网期间付款 — 请处理",
  "Taken offline — needs a decision": "离线收单 · 待处理",
  "I checked the refund reached the guest": "我已确认退款已到顾客账上",
  "Mark as checked": "标记为已核对",
  "Overdue since ": "逾期自 ",
  "Due ": "截止 ",
  "Was due ": "原截止 ",
  "Paid on card machine": "已用刷卡机付款",
  "Paid on card machine ": "已用刷卡机付款 ",
  "Paid on card machine {value} · {takenAt}": "已用刷卡机付款 {value} · {takenAt}",
  // Batch 72: a guest's round staff took at the table.
  "Paid on card machine at the table {value} · {takenAt}":
    "已在桌边用刷卡机收款 {value} · {takenAt}",
  "Paid in cash at the table {value} · {takenAt}": "已在桌边收现金 {value} · {takenAt}",
  "Paid on card machine · {amount}": "已用刷卡机付款 · {amount}",
  "Paid on card machine · {totalMinor}": "已用刷卡机付款 · {totalMinor}",
  "Paid on the card machine.": "已用刷卡机付款。",
  "Paid on the store's card machine ({value}) at {takenAt}.":
    "已于 {takenAt} 在门店刷卡机上付款（{value}）。",
  "Paid on the store's card machine. To refund it in full before the kitchen starts, cancel the order. To refund some items, a manager opens Payments and refunds, records the refund, makes it on the card machine and records it there.":
    '已用门店刷卡机付款。如需在厨房开始前全额退款，请取消订单。如需退部分商品，由店长打开"付款与退款"，记录退款、在刷卡机上退款并在那里记录。',
  "Paid online": "在线付款",
  "Paid online ": "已在线付款 ",
  "Paid online at a time the store was offline{value}. It was not refunded automatically. {value2} If you already made it from a paper ticket, accept it, then mark it ready and hand it over as usual.":
    "门店离线时{value}已在线付款，没有自动退款。{value2}如果已按纸质小票做好，请先接单，再照常标记做好并交付。",
  "Online minus refunds": "线上减去退款",
  "Paid without a fulfillable order": "已付款但订单无法完成",
  "Paid · the kitchen gets it once you accept it": "已付款 · 接单后厨房才会收到",
  "Paid, but not sent to the kitchen yet. Accept it in Orders now (or ask a manager to): an order that isn't accepted in time expires and must be refunded on the card machine.":
    "已付款，但尚未发送到厨房。请立即在订单页接单（或请店长接单）：未及时接单的订单会过期，需在刷卡机上退款。",
  "Paid, but not sent to the kitchen yet. Accept it on this order now.":
    "已付款，但尚未发送到厨房。请立即在此订单上接单。",
  "Paper order": "纸质订单",
  "Part of the order hasn't been paid. Ask the guest to finish paying on their phone, or cancel the unpaid round on the Orders page.":
    "订单有部分未付款。请顾客在手机上完成付款，或在订单页取消未付款的轮次。",
  "Participant {value} · Joined {value2}": "参与者 {value} · 加入于 {value2}",
  "Participant {value} · Joined {value2}{value3}": "参与者 {value} · 加入于 {value2}{value3}",
  "Participants unavailable. Refresh to try again.": "参与者暂不可用。请刷新重试。",
  "Partner integration": "合作方接入",
  "Pause and resume online ordering for the Store": "暂停和恢复门店的线上点单",
  "Pause duration (minutes)": "暂停时长（分钟）",
  "Pause new service for a limited time. Existing paid orders and occupied dining tables remain active.":
    "在有限时间内暂停新的服务。已付款的订单和有客的堂食桌台保持不变。",
  "Pause service": "暂停服务",
  "Pause service safely": "安全地暂停服务",
  Paused: "已暂停",
  "Paused until the connection returns.": "网络恢复前暂停。",
  Payment: "付款",
  "Payment methods": "付款方式",
  "The payment methods were changed elsewhere. Refresh and check them before saving.":
    "付款方式在别处被修改了。保存前请刷新并核对。",
  "Payment methods saved. Choose them below, then save the setup draft to keep that choice.":
    "付款方式已保存。请在下方选用，然后存为草稿以保留这个选择。",
  "Payment failed · being cancelled automatically": "付款失败 · 正在自动取消",
  "Payment failed · don't prepare": "付款失败 · 不要制作",
  "Payment failed · will be cancelled automatically at {at}": "付款失败 · 将于 {at} 自动取消",
  "Payment just arrived: the guest paid for this round, so nothing was cancelled. Refresh to see it as paid.":
    "付款刚刚到账：顾客已为这一轮付款，因此没有取消。请刷新查看已付款状态。",
  "Payment provider status": "支付方状态",
  "Payment reconciliation difference": "付款对账差异",
  "Payment reconciliation follow-up": "付款对账跟进",
  "Payment settings": "付款设置",
  "Payment settings could not be loaded. Refresh when connected; an earlier save remains protected.":
    "无法加载付款设置。联网后请刷新；之前的保存仍受保护。",
  "Payment source unavailable": "付款来源不可用",
  "Payment status": "付款状态",
  "Payment time ended at {at} · being released": "付款时间已于 {at} 结束 · 正在释放",
  "Payment unavailable": "付款暂不可用",
  "Payment {value} · refunds and details": "付款 {value} · 退款与详情",
  Payments: "付款",
  "Payments and refunds": "付款与退款",
  "Payments and refunds for this order are handled by a manager. Ask a manager if the guest needs a refund.":
    "这笔订单的付款与退款由店长处理。如果顾客需要退款，请找店长。",
  "Payments for this day differ": "这一天的付款不一致",
  "Payments needing attention": "需要处理的付款",
  "Payments taken": "已收款",
  "Payments taken (store / payment provider)": "已收款（门店 / 支付方）",
  Pending: "处理中",
  "Pending approval": "等待批准",
  "Pending {pending} · Provider unknown {providerUnknown} · differences {reconciliationDifferences}":
    "处理中 {pending} · 支付方状态未知 {providerUnknown} · 差异 {reconciliationDifferences}",
  "Pending {pending} · ready {ready} · in progress {inProgress} · completed {completed} · exceptions {exceptions}":
    "处理中 {pending} · 已做好 {ready} · 进行中 {inProgress} · 已完成 {completed} · 异常 {exceptions}",
  "Permission denied. Only the person who made it, or an Owner, can do this.":
    "没有权限。只有提交人或店主可以执行此操作。",
  "Permission denied. Someone other than the person who made this change, with approval access, must approve it.":
    "没有权限。需要由提交人以外、有审批权限的人批准。",
  "Permission groups": "权限分组",
  "Permission-trimmed Store configuration": "按权限裁剪的门店配置",
  "Permission-trimmed controls": "按权限裁剪的控件",
  "Permissions ({size} selected)": "权限（已选 {size} 项）",
  "Phone ends in": "手机号末尾为",
  "Phone is dead, lost or left behind": "手机没电、丢失或忘带",
  Photo: "照片",
  "Photo description (alt text)": "照片描述（替代文本）",
  "Photo description changed": "照片描述已更改",
  "Photo description: {altText}": "照片描述：{altText}",
  "Photo not described.": "照片未描述。",
  "Photo preview, not described yet": "照片预览，尚未描述",
  "Photo removed": "照片已移除",
  "Photo replaced": "照片已更换",
  "Picked up": "已取餐",
  Pickup: "自取",
  "Pickup · Order {orderNumber}": "自取 · {orderNumber} 号单",
  "Pickup Queue unavailable": "取餐队列暂不可用",
  "Pickup changed": "取餐已变更",
  "Pickup code": "取餐码",
  "Pickup code check": "取餐码核对",
  "Pickup codes have 6 digits. Ask the customer to read the code again.":
    "取餐码是 6 位数字。请顾客再读一次。",
  "Pickup customer": "自取顾客",
  "Pickup for {name}": "{name}的自取单",
  "Pickup handoff could not be confirmed": "取餐交付未能确认",
  "Pickup hours are over, so the counter can't take a new order now. A paper order taken earlier can still be entered under Paper order.":
    '自取时间已结束，柜台现在不能接新订单。之前记录的纸质订单仍可在"纸质订单"中录入。',
  "Pickup is unavailable": "取餐暂不可用",
  "Pickup pages": "取餐分页",
  "Pickup proof verification could not be confirmed": "取餐凭证核验未能确认",
  "Pickup times have run out in the system, so no pickup order can be entered right now. Nothing was sent or charged. Take this order on paper and charge it on the card machine, then enter it under Paper order once pickup times are back. Tell a manager — Home shows the alert.":
    '系统中的自取时段已用完，目前无法录入自取订单。未发送任何内容，也未收费。请用纸质记录订单并在刷卡机上收款，自取时段恢复后在"纸质订单"中录入。请告诉店长 — 首页会显示提醒。',
  "Pickup unavailable": "取餐暂不可用",
  "Pickups from earlier days": "较早营业日的取餐",
  "Pickups from earlier days: check whether they were collected, then close them":
    "较早营业日的取餐：核对是否已被取走，然后关闭",
  "Pickups not collected: a manager marks them not collected": "未取的餐：由店长标记为未取餐",
  "Pickups unavailable": "取餐暂不可用",
  "Pickups waiting": "等待取餐",
  "Pilot: changes apply to the Brand's product directly, without a separate publication review; every change is recorded with its author.":
    "试点：更改直接应用到品牌的商品，不需要单独的发布审核；每次更改都会记录作者。",
  "Place or release a lot quality hold": "设置或解除批次质量冻结",
  Placed: "下单时间",
  "Please wait before taking another action.": "请稍候再进行其他操作。",
  "Please wait.": "请稍候。",
  "Policy unavailable": "策略不可用",
  "Post goods receipts (Store direct or PO-linked)": "过账收货单（门店直采或关联采购单）",
  "Post opening stock": "过账期初库存",
  "Post receipt": "过账收货",
  "Post the audited opening stock initialization": "过账经审核的期初库存",
  "Postal code": "邮政编码",
  Posted: "已过账",
  "Posted. These quantities are the Store's opening stock.": "已过账。这些数量即为门店的期初库存。",
  "Posting sets the Store's opening stock from these {length} lines. It happens once per Store and cannot be edited afterwards; later changes go through receipts, counts and waste.":
    "过账会根据这 {length} 行设定门店的期初库存。每家门店只做一次，之后不能编辑；后续变化通过收货、盘点和报损记录。",
  "Preparation loss %": "制备损耗 %",
  "Preparation time (minutes)": "制作时间（分钟）",
  "Prepared food": "预制食品",
  "Preparing…": "正在准备…",
  "Previous page": "上一页",
  "Previous step": "上一步",
  Price: "价格",
  "Price at checkout": "结账价格",
  "Price book": "价目表",
  "Price book · Brand": "价目表 · 品牌",
  "Price books used at this Store": "本店使用的价目表",
  "Price here": "本店价格",
  "Price now": "现价",
  "Price of {label} on every product": "{label}在所有商品上的价格",
  "Price of {productName} {sizeName}": "{productName} {sizeName}的价格",
  Prices: "价格",
  "Prices are unavailable": "价格暂不可用",
  "Prices changed since you opened the page. Refresh and check again.":
    "你打开页面后价格已变更。请刷新后再核对。",
  "Prices needed": "需要价格",
  "Prices published, approved by you alone. Customers pay them from now on.":
    "价格已发布，由你单独批准。顾客从现在起按此价格付款。",
  "Prices published. Customers pay them from now on.": "价格已发布。顾客从现在起按此价格付款。",
  "Prices saved.": "价格已保存。",
  "Prices saved. They take effect when another person who may approve prices publishes them.":
    "价格已保存。由另一位有价格审批权限的人发布后生效。",
  "Prices saved. They take effect when you publish them below.": "价格已保存。在下方发布后生效。",
  "Prices · Brand": "价格 · 品牌",
  Primary: "主导航",
  "Prince Edward Island": "爱德华王子岛省",
  Print: "打印",
  "Print all codes": "打印所有桌台二维码",
  "Privacy notice link": "隐私声明链接",
  Processing: "处理中",
  Product: "商品",
  "Product label": "产品标签",
  "Product publication action could not be confirmed": "商品发布操作未能确认",
  "Product save could not be confirmed": "商品保存未能确认",
  Products: "商品",
  "Products and their sizes are shared by every Store of the Brand. A size is what a customer orders; prices, menus and recipes refer to it.":
    "商品及其规格由品牌下所有门店共用。规格就是顾客点的东西；价格、菜单和配方都引用它。",
  "Products are unavailable": "商品暂不可用",
  "Products that cannot be taxed": "无法计税的商品",
  "Products · Brand": "商品 · 品牌",
  "Products, menus and prices, including approving another person's changes":
    "商品、菜单和价格，包括批准他人的更改",
  "Professional and legal review are not evaluated.": "尚未经过专业和法律审核。",
  "Professional review valid until": "专业审核有效至",
  Profile: "资料",
  Progress: "进度",
  Projection: "投影",
  "Projection stale": "投影已过时",
  "Provider statement for {businessDate}": "{businessDate} 的支付方对账单",
  "Provider unavailable": "支付方不可用",
  "Province or region code": "省或地区代码",
  "Province or territory": "省或地区",
  "Publication checks": "发布检查",
  "Publication has not been evaluated.": "尚未评估发布。",
  "Publication recorded.": "已记录发布。",
  Publish: "发布",
  "Publish Store configuration": "发布门店配置",
  "Publish an Option Set release": "发布选项组版本",
  "Publish approved configuration": "发布已批准的配置",
  "Publish feature control changes": "发布功能控制更改",
  "Publish kitchen instructions": "发布厨房做法",
  "Publish name and contact details": "发布名称和联系方式",
  "Publish on my own": "自行发布",
  "Publish or schedule Store configuration": "发布或计划门店配置",
  "Publish or schedule a Menu release": "发布或计划菜单版本",
  "Publish receipt template": "发布收据模板",
  "Publish recipe": "发布配方",
  "Publish recipe versions": "发布配方版本",
  "Publish releases": "发布版本",
  "Publish setup": "发布设置",
  "Publish {length} price{value}": "发布 {length} 个价格",
  Published: "已发布",
  "Published fee configuration": "已发布的费用配置",
  "Published hours": "已发布的营业时间",
  "Published receipt template": "已发布收据模板",
  "Published receipt template selection": "已发布收据模板选择",
  "Published receipt templates could not be loaded. Refresh to try again; the saved selection is kept.":
    "无法加载已发布的收据模板。请刷新重试；已保存的选择会保留。",
  "Published sub-recipe": "已发布的子配方",
  "Published. Customers at this Store now see this menu.": "已发布。本店顾客现在看到此菜单。",
  "Published. Customers at this Store see this menu, except {length} item{value} not offered here yet: {hiddenNames}.":
    "已发布。本店顾客会看到此菜单，但有 {length} 项本店尚未提供的商品除外：{hiddenNames}。",
  "Published. Customers see these details the next time a page opens or refreshes, and receipts issued from now on use this name. Receipts already issued keep the name they were issued with.":
    "已发布。顾客下次打开或刷新页面时会看到这些信息，从现在起开出的收据使用这个名称。已开出的收据保留开出时的名称。",
  "Published. Kitchen tickets show these steps for every SKU that uses this recipe.":
    "已发布。使用此配方的每个 SKU 的厨房票据都会显示这些步骤。",
  "Published. The next menu publication offers this option with its recipe.":
    "已发布。下次发布菜单时会连同配方提供此选项。",
  "Publishing fixes these prices for good. {value}": "发布会永久固定这些价格。{value}",
  "Publishing makes this version the menu customers order from, starting now{value}":
    "发布后此版本立即成为顾客点单所用的菜单{value}",
  "Publishing needs an approved Cost review and an approved Food safety review of exactly this version, by two different reviewers who are not the author and still hold reviewer permission.":
    "发布需要对完全相同的这个版本分别通过成本审核和食品安全审核，由两位非作者且仍有审核权限的不同审核人批准。",
  "Publishing needs an approved cost review and an approved food-safety review, by two people other than the author.":
    "发布需要由作者以外的两个人分别批准成本审核和食品安全审核。",
  "Publishing needs someone other than the person who last changed the draft, holding price approval.":
    "发布需要由最后修改草稿者以外、持有价格审批权限的人进行。",
  "Publishing this setup changes the Store’s opening hours:": "发布此设置会更改门店的营业时间：",
  "Publishing…": "正在发布…",
  "Put away at": "存放于",
  "Put back in progress": "重新改为制作中",
  "QST registration number (Québec only)": "QST 登记号（仅限魁北克省）",
  "Quality problem": "质量问题",
  "Quantities are never edited here; stock changes only through receipts, counts and waste.":
    "此处从不编辑数量；库存只通过收货、盘点和报损变化。",
  Quantity: "数量",
  "Still to choose: {groups}": "还要选：{groups}",
  "Quantity (": "数量（",
  "Quantity ({unit})": "数量（{unit}）",
  "Quantity served · {displayName} · round {batchSequence}":
    "上桌数量 · {displayName} · 第 {batchSequence} 轮",
  "Quantity {quantity}": "数量 {quantity}",
  Quebec: "魁北克省",
  Queue: "队列",
  Queued: "排队中",
  "Queued {queued} · in progress {inProgress} · completed {completed} · exceptions {exceptions}":
    "排队 {queued} · 进行中 {inProgress} · 已完成 {completed} · 异常 {exceptions}",
  "Quick periods": "快速选择时段",
  "RPT-OPS-DASHBOARD · Operational reporting": "RPT-OPS-DASHBOARD · 运营报表",
  "Ran out of something? Mark it sold out and customers can no longer order it. It comes back by itself when today's business day ends, or when you mark it back in stock.":
    "有东西用完了？标记售罄后顾客就不能再点。今天的营业日结束时，或你标记恢复库存时，它会自动恢复。",
  "Rankin Inlet, Nunavut": "兰金因莱特，努纳武特地区",
  Rates: "税率",
  "Raw material": "原材料",
  RawMaterial: "原材料",
  "Read Category audit": "查看商品分类审计记录",
  "Read Inventory Item audit": "查看库存品项审计记录",
  "Read Menu drafts and releases": "查看菜单草稿和版本",
  "Read Option Set audit": "查看选项组审计记录",
  "Read Product audit": "查看商品审计记录",
  "Read SKU audit": "查看规格审计记录",
  "Read Stock Sites and Storage Locations": "查看库存点和库位",
  "Read Store profile, hours and service configuration": "查看门店资料、营业时间和服务配置",
  "Read Store roles and their permissions": "查看门店角色及其权限",
  "Read Store staff and assignments": "查看门店员工和分配",
  "Read goods receipts": "查看收货单",
  "Read on-hand, reserved and available stock": "查看现有、预留和可用库存",
  "Read price books": "查看价目表",
  "Read recipes and their ingredient requirements": "查看配方及其配料需求",
  "Read registered product content": "查看已登记的商品内容",
  "Read stock adjustments": "查看库存调整",
  "Read stock counts": "查看盘点",
  "Read stock transfers": "查看库存调拨",
  "Read tables and their availability": "查看桌台及其可用状态",
  "Read tax configuration": "查看税务配置",
  "Read the Kitchen board and work items": "查看厨房看板和工作项",
  "Read the Store order queue and order details": "查看门店订单队列和订单详情",
  "Read the Store task inbox": "查看门店任务收件箱",
  "Read the Store's day-end settlement and payment statement check":
    "查看门店日结和支付方对账单核对",
  "Read the Store's sales, item, hourly and tip reports": "查看门店的销售、商品、按小时和小费报表",
  "Read the allergen registry and ingredient declarations": "查看过敏原清单和配料申报",
  "Read the pickup queue": "查看取餐队列",
  "Read waste records": "查看报损记录",
  "Read-only until reconnected": "重新联网前只读",
  "Reading current orders…": "正在读取当前订单…",
  "Reading current work…": "正在读取当前工作…",
  "Reading items…": "正在读取商品…",
  "Reading or recording current reconciliation…": "正在读取或记录当前对账…",
  "Reading the Store's exceptions…": "正在读取门店的异常…",
  "Reading the amount to charge…": "正在读取应收金额…",
  "Reading the day…": "正在读取这一天…",
  "Reading the order…": "正在读取订单…",
  "Reading the store's sales…": "正在读取门店的销售…",
  "Reading…": "正在读取…",
  "Still checking": "仍在查看",
  "Not answered yet: {value}": "尚未读到：{value}",
  Ready: "已做好",
  "Ready for collection": "可以取餐",
  "Ready for pickup": "可以取餐",
  "Ready for {wait}": "已做好 {wait}",
  "Ready to print": "可以打印",
  "Ready to serve": "可上桌",
  "Ready: ": "就绪：",
  Reason: "原因",
  "Reason (optional)": "原因（可选）",
  "Reason for turning it {value}": "{value}的原因",
  "Reason {value}": "{value}的原因",
  "Reason: {value}": "原因：{value}",
  "Reason: {value} ·": "原因：{value} ·",
  "Reassign the {memberCount} staff holding this role before deactivating it.":
    "停用此角色前，请先为持有它的 {memberCount} 位员工重新分配角色。",
  Receipt: "收货单",
  "Receipt and privacy details are unavailable": "收据和隐私信息暂不可用",
  "Receipt and privacy details could not be loaded": "无法加载收据和隐私信息",
  "Receipt field preview": "收据字段预览",
  "Receipt language": "收据语言",
  "{language} ({region})": "{language}（{region}）",
  "Receipt layout selection": "收据版式选择",
  "Receipt styles": "收据样式",
  "Receipt styles could not be loaded. They are read again once the connection is back; an earlier save remains protected.":
    "无法加载收据样式。网络恢复后会自动重新读取；之前的保存仍受保护。",
  "Receipt required fields selection": "收据必备字段选择",
  "Receipt settings": "收据设置",
  "Receipt template": "收据模板",
  "Receipt draft": "收据草稿",
  "Receipt drafts": "收据草稿",
  "Receipt template in use today": "目前使用的收据模板",
  "Receipt template in use today (the one the Store started with)":
    "目前使用的收据模板（门店开业时的那个）",
  "Receipt template review status": "收据模板审核状态",
  "Receipt template the Store started with": "门店开业时的收据模板",
  "Receipts and privacy": "收据与隐私",
  "Receive goods": "收货",
  "Receive goods · Store direct": "收货 · 门店直采",
  Received: "已收货",
  Receiving: "收货",
  "Receiving is unavailable": "收货暂不可用",
  "Recent changes": "最近更改",
  "Recently finished · {length}": "最近完成 · {length}",
  Recipe: "配方",
  "Recipe Developer": "配方开发",
  "Recipe Reviewer": "配方审核",
  "Recipe change": "配方更改",
  "Recipe · {code}{value}": "配方 · {code}{value}",
  "Recipe · {value}": "配方 · {value}",
  Recipes: "配方",
  "Recipes are shared by every Store of the Brand. A recipe is published after an independent cost review and food safety review; a SKU uses its recipe to reserve and consume stock and to show kitchen instructions. Source as of":
    "配方由品牌下所有门店共用。配方经独立的成本审核和食品安全审核后发布；SKU 用其配方预留和消耗库存，并显示厨房做法。数据截至",
  "Recipes are unavailable": "配方暂不可用",
  "Recipes · Brand": "配方 · 品牌",
  "Recipes, menu and products, pricing, supply items and Brand staff roles":
    "配方、菜单和商品、定价、物料以及品牌员工角色",
  "Reconciliation records could not be read.": "无法读取对账记录。",
  "Reconciliation with the payment provider": "与支付方对账",
  "Reconnect and refresh before handing over a pickup.": "请重新联网并刷新后再交付。",
  "Reconnect and refresh before taking an action.": "请重新联网并刷新后再操作。",
  "Reconnect to load your Store workspace.": "请重新联网以加载门店工作台。",
  "Record a Store task failure": "记录门店任务失败",
  "Record a delivery": "记录收货",
  "Record card-machine payment": "记录刷卡机付款",
  "Record card-machine refund": "记录刷卡机退款",
  "Record completed quantity and mark items ready": "记录完成数量并标记商品做好",
  "Record declaration": "记录申报",
  "Record deliveries and store purchases here as they arrive.": "在送货和门店采购到达时在此记录。",
  "Record ingredient allergen declarations": "记录配料过敏原申报",
  "Record items served": "记录已上桌的商品",
  "Record the card machine refund": "记录刷卡机退款",
  "Record the payment by {at}. If it isn't paid by then the order is released and its items go back to stock.":
    "请在 {at} 前记录付款。未付款的订单将被释放，商品退回库存。",
  "Record the payment by {at}. The kitchen starts this round once it is recorded here; if it isn't recorded by then, the round is cancelled.":
    "请在 {at} 前记录付款。在此记录后厨房才开始制作；到时仍未记录，这一轮会被取消。",
  "Record this allergen list for approval": "记录这份过敏原清单以待批准",
  "Record waste": "记录报损",
  "Record waste when it happens; it leaves stock at once. Records worth ${reviewThresholdMinor} or more, or without a known cost, are reviewed by a manager. Source as of":
    "报损发生时请及时记录；会立即从库存扣除。价值 ${reviewThresholdMinor} 及以上或成本未知的记录由店长审核。数据截至",
  "Record what arrived. Only accepted quantities enter stock; rejected and damaged quantities are kept with a reason. A posted receipt cannot be edited, only voided.":
    "记录到货内容。只有验收的数量会入库；拒收和损坏的数量会连同原因保留。已过账的收货单不能编辑，只能作废。",
  Recorded: "已记录",
  "Recorded after an outage (taken on paper)": "停电/断网后补录（纸质记录）",
  "Recorded after outage": "停电/断网后补录",
  "Recorded after the outage and accepted. If it was already made and handed over, mark it ready in Kitchen and handed over in Pickup.":
    "停电/断网后补录并已接单。如果已经做好并交付，请在厨房标记做好，并在取餐页标记已交付。",
  "Recorded after the outage and added to the table's order. If it was already made and served, mark it ready in Kitchen and served on the order.":
    "停电/断网后补录并已加入该桌订单。如果已经做好并上桌，请在厨房标记做好，并在订单上标记已上桌。",
  "Recorded configuration history": "已记录的配置记录",
  "Recorded fee configuration": "已记录的费用配置",
  "Recorded review": "已记录的审核",
  "Recorded: refunded on the card machine.": "已记录：已在刷卡机上退款。",
  "Recording handoff…": "正在记录交付…",
  "Recording served quantity…": "正在记录上桌数量…",
  "Recording…": "正在记录…",
  "Recover a feature control after failure": "在功能控制失败后恢复",
  "Recover earlier template review action": "恢复之前的模板审核操作",
  "Recover earlier template submission": "恢复之前的模板提交",
  "Recover original configuration request": "恢复原来的配置请求",
  "Recover original payment save": "恢复原来的付款保存",
  "Recover original save": "恢复原来的保存",
  "Recover original receipt draft save": "恢复原来的收据草稿保存",
  "Recover original {label} save": "恢复原来的{label}保存",
  "Recover original {value} save": "恢复原来的{value}保存",
  "Recover the original approval or publication before another write or template selection.":
    "再次写入或选择模板前，请先恢复原来的批准或发布。",
  Refresh: "刷新",
  "Refresh Store configuration": "刷新门店配置",
  "Refresh before confirming a handoff.": "确认交付前请先刷新。",
  "Refresh before relying on operational results.": "依赖运营结果前请先刷新。",
  "Refresh before taking an action.": "操作前请先刷新。",
  "Refresh configuration history": "刷新配置记录",
  "Refresh fee classification choices": "刷新费用税类选项",
  "Refresh lines where stock moved": "刷新库存有变动的行",
  "Refresh list": "刷新列表",
  "Refresh order": "刷新订单",
  "Refresh orders": "刷新订单",
  "Refresh participants": "刷新参与者",
  "Refresh the saved payment methods": "刷新已保存的付款方式",
  "Refresh saved setup": "刷新已保存的设置",
  "Read the saved draft again": "重新读取已保存的草稿",
  "Refresh saved templates": "刷新已保存的模板",
  "Refresh saved {value}": "刷新已保存的{value}",
  "Refresh service status": "刷新服务状态",
  "Refresh serving progress": "刷新上桌进度",
  "Refresh tables": "刷新桌台",
  "Read the list again": "重新读取列表",
  "Refresh the authoritative Store version before attempting another change.":
    "再做其他更改前，请先刷新门店的权威版本。",
  "Refresh the authorized Store and filter scope.": "刷新已授权的门店和筛选范围。",
  "Refresh the page before acknowledging or assigning this difference.":
    "确认或指派此差异前，请先刷新页面。",
  "Refresh to see its current state before trying again.": "重试前请先刷新查看其当前状态。",
  "Refresh to see the current pickup before trying again.": "重试前请先刷新查看当前取餐。",
  Refund: "退款",
  "Refund approval": "退款批准",
  "Refund approval could not be confirmed": "退款批准未能确认",
  "Refund chosen · refund pending": "已选择退款 · 退款处理中",
  "Refund chosen. The customer's payment is being refunded in full.":
    "已选择退款，顾客的付款正在全额退回。",
  "Refund differs": "退款不一致",
  "Refund instead": "改为退款",
  "Refund of an unmatched provider charge: {count} · {amountMinor}":
    "退回未匹配的支付方扣款：{count} · {amountMinor}",
  "Refund order": "退款",
  "Refund order {orderNumber}": "为 {orderNumber} 号单退款",
  "Refund request could not be confirmed": "退款申请未能确认",
  "Refund source unavailable": "退款来源不可用",
  "Refund {amount} on the card machine": "在刷卡机上退款 {amount}",
  "Refund {refundMinor} in full, including tip, on the card machine.":
    "在刷卡机上全额退款 {refundMinor}，包括小费。",
  "Refund {refund} (items and tax).": "退款 {refund}（商品和税）。",
  "Refund {refund} (items, tax and {value} of the tip).":
    "退款 {refund}（商品、税和小费中的 {value}）。",
  "Refund {value} on the store's card machine, then record it here.":
    "请在门店刷卡机上退款 {value}，再在此记录。",
  Refunded: "已退款",
  Refunding: "正在退款",
  "Refunded (ours / provider)": "已退款（本店 / 支付方）",
  "Refunded in full on the store's card machine, including any tip.":
    "已在门店刷卡机上全额退款，包括小费。",
  "Refunded in full ·": "已全额退款 ·",
  "Refunded on card machine": "刷卡机退款",
  "Refunded to the customer's original payment method.": "已退回顾客原付款方式。",
  "Refunded {amount} on card machine": "已在刷卡机上退款 {amount}",
  "Refunded {refunded} of the online payment.": "已退回在线付款中的 {refunded}。",
  "Refunded · check by ": "已退款 · 请核对，截止 ",
  "Refunded · check overdue since ": "已退款 · 核对逾期自 ",
  "Refunded — check by end of day": "已退款 — 请在当天结束前核对",
  "Refunded — store check overdue": "已退款 — 门店核对已逾期",
  "Refunded.": "已退款。",
  Refunds: "退款",
  "Refunds (store / payment provider)": "退款（门店 / 支付方）",
  "Refunds ({refundCount})": "退款（{refundCount}）",
  "Refunds above $100 for an order, from an earlier business day or more than 24 hours after payment need an owner or finance member who did not ask for them. Approve in person: both of you confirm with your authenticator code, then the refund is sent.":
    "单笔订单超过 $100、来自较早营业日或付款超过 24 小时的退款，需由未提出申请的店主或财务人员批准。当面批准：双方都用验证器验证码确认后，退款才会发出。",
  "Refunds approved by the owner alone could not be read.": "无法读取由店主单独批准的退款。",
  "Refunds awaiting approval": "等待批准的退款",
  "Refunds could not be loaded": "无法加载退款",
  "Refunds for this day differ": "这一天的退款不一致",
  "Refunds on this order would total more than $100": "这笔订单的退款总额将超过 $100",
  "Refunds the owner approved alone": "店主单独批准的退款",
  "Regina and Saskatoon, Saskatchewan": "里贾纳和萨斯卡通，萨斯喀彻温省",
  "Register and remove the Store's shared tablets for staff PIN sign-in":
    "登记和移除门店用于员工 PIN 登录的共享平板",
  "Register product content": "登记商品内容",
  "Registration evidence valid until": "登记证明有效至",
  Reject: "拒绝",
  "Reject a change": "拒绝更改",
  "Reject cost": "拒绝成本",
  "Reject food safety": "拒绝食品安全",
  Rejected: "已拒单",
  "Rejected — change and save again": "已拒绝 — 请修改后再次保存",
  "Rejection recorded.": "已记录拒绝。",
  "Release again": "再次释放",
  "Release held ingredients": "释放占用的配料",
  "Released. The ingredients are back in stock.": "已释放，配料已退回库存。",
  "Releasing…": "正在释放…",
  Reload: "重新加载",
  "Reload configuration": "重新加载配置",
  "Reloaded the latest saved hours.": "已重新加载最新保存的营业时间。",
  "Reload the list": "重新加载列表",
  "Reload the saved configuration before reviewing this action.":
    "审核此操作前，请先重新加载已保存的配置。",
  Remake: "重做",
  "Remake a finished dish or put a dish marked done by mistake back in progress":
    "重做已完成的菜，或把误标为完成的菜改回制作中",
  "Remake cancelled": "重做已取消",
  "Remake cancelled — opened by mistake": "重做已取消 — 误开",
  "Remake done": "重做完成",
  "Remake not cancelled": "重做未取消",
  "Remake not recorded": "重做未记录",
  "Remake result unknown": "重做结果未知",
  "Remake sent to the kitchen": "重做已发送到厨房",
  "Remake updated": "重做已更新",
  "Remake {displayName}": "重做{displayName}",
  "Remake {displayName}, {item}": "重做{displayName}，{item}",
  "Remake · ": "重做 · ",
  Remakes: "重做",
  "Remakes could not be refreshed. The board keeps trying.": "重做信息无法刷新。看板会继续尝试。",
  "Remaking — kitchen is making it again": "重做中 — 厨房正在重新制作",
  Remove: "移除",
  "Remove Store-specific recipe": "移除本门店专用配方",
  "Remove an ingredient": "移除一种配料",
  "Remove exception {value}": "移除例外 {value}",
  "Remove from this Store": "从本门店移除",
  "Remove ingredient": "移除配料",
  "Remove interval {value}": "移除时段 {value}",
  "Remove line": "移除此行",
  "Remove photo": "移除照片",
  "Remove role": "移除角色",
  "Remove section": "移除分区",
  "Remove step": "移除步骤",
  "Remove tablet": "移除平板",
  "Remove {label}": "移除{label}",
  "Remove {label}?": "移除{label}？",
  "Remove {name}": "移除{name}",
  "Removed from the menu (customers no longer see them): {value}.":
    "已从菜单移除（顾客不再看到）：{value}。",
  Rename: "重命名",
  "Rename {name}": "重命名{name}",
  "Renamed to {label}.": "已重命名为{label}。",
  "Renew an effective period": "续期生效时段",
  "Reopen for changes": "重新打开以修改",
  "Reopen the Store live gate": "重新打开门店上线检查",
  Replace: "更换",
  "Replace an ingredient (same amount)": "替换一种配料（相同数量）",
  "Replace code": "更换桌台二维码",
  "Replace join code": "更换入桌码",
  "Replace photo": "更换照片",
  "Replace the code for table {stableLabel}?": "更换桌台 {stableLabel} 的码？",
  "Replace with": "替换为",
  "Replaced by a newer version": "已被新版本替换",
  "Replacing the join code invalidates the previous code. Existing participants remain joined.":
    "更换入桌码会让之前的码失效。已加入的参与者保持加入。",
  "Report period": "报表时段",
  "Report, acknowledge and resolve Kitchen exceptions": "报告、确认和解决厨房异常",
  Reported: "已报告",
  "Reporting disabled": "报表已停用",
  Reports: "报表",
  "Reports unavailable": "报表暂时读不到",
  "Request an ordinary refund within policy": "按政策申请普通退款",
  "Request assignment": "申请分配",
  "Request refund of {amount}": "申请退款 {amount}",
  "Requested ·": "已申请 ·",
  "Required receipt fields": "收据必备字段",
  "Required — orders, refunds and records show who did what.":
    "必填 — 订单、退款和记录会显示是谁做的。",
  "Required. Guests can't be seated here until you mark it available.":
    "必填。标记可用之前，不能在这里安排入座。",
  "Requires the WP-2192 Store authoring Command": "需要 WP-2192 门店编辑命令",
  "Resend invitation": "重新发送邀请",
  "Reset PIN": "重置 PIN",
  "Reset a staff member's PIN for the Store's shared tablets": "重置员工用于门店共享平板的 PIN",
  "Reset {name}'s PIN": "重置{name}的 PIN",
  "Reset {name}'s PIN?": "重置{name}的 PIN？",
  "Reset — waiting for a new PIN": "已重置 — 等待新 PIN",
  "Resolute, Nunavut": "雷索卢特，努纳武特地区",
  Resolved: "已解决",
  "Resolved recently: {value}": "最近已解决：{value}",
  "Resolved: nothing more to do. It stays in the store's history.":
    "已解决：无需再处理。它会保留在门店记录中。",
  "Resolved: the day was checked again": "已解决：已重新核对当天",
  "Resolved: this payment was checked again": "已解决：已重新核对这笔付款",
  Restore: "恢复",
  Result: "结果",
  "Result per size for {optionName}": "{optionName}在各规格上的结果",
  "Result unknown. Approve again to retry the same approval — it will not refund twice.":
    "结果未知。请再次批准以重试同一批准 — 不会重复退款。",
  "Result unknown. Decline again with the same reason — it is recorded once.":
    "结果未知。请用相同原因再次拒绝 — 只会记录一次。",
  "Result unknown. Keep this page open and retry the same acknowledgment after restoring your connection and access.":
    "结果未知。请保持此页面打开，恢复网络和权限后重试同一确认。",
  "Result unknown. Keep this page open and retry the same action after restoring your connection and access.":
    "结果未知。请保持此页面打开，恢复网络和权限后重试同一操作。",
  "Result unknown. Record it again; the same refund is never counted twice.":
    "结果未知。请再次记录；同一笔退款绝不会重复计算。",
  "Result unknown. Release again to recover the result — nothing is released twice.":
    "结果未知。请再次释放以取得结果 — 不会重复释放。",
  "Result unknown. Retry the same action to recover its result.":
    "结果未知。请重试同一操作以取得结果。",
  "Result unknown. Retry the same cancellation to recover its result.":
    "结果未知。请重试同一取消以取得结果。",
  "Result unknown. Retry the same close to recover its result.":
    "结果未知。请重试同一关闭以取得结果。",
  "Result unknown. Try again — the change is recorded once.":
    "结果未知。请重试 — 更改只会记录一次。",
  "Result unknown. Try again; the refund is only made once.":
    "结果未知。请重试；退款只会执行一次。",
  "Resume as current operator": "以当前操作员身份继续",
  "Resume {value}": "恢复{value}",
  Retire: "停用",
  "Retire for good": "永久停用",
  "Retire {name}": "停用{name}",
  "Retire {retiringEntry} for good?": "永久停用{retiringEntry}？",
  Retired: "已停用",
  "Retired {label}.": "已停用{label}。",
  Retry: "重试",
  "Retry acceptance for ": "重试接单 ",
  "Retry approve": "重试批准",
  "Retry archive": "重试归档",
  "Retry configuration request": "重试配置请求",
  "Retry discard": "重试放弃",
  "Retry exact receipt draft save": "重试完全相同的收据草稿保存",
  "Retry exact template review action": "重试完全相同的模板审核操作",
  "Retry exact template submission": "重试完全相同的模板提交",
  "Retry loading exceptions": "重新加载异常",
  "Retry publish": "重试发布",
  "Retry same acknowledgment": "重试同一确认",
  "Retry same approval": "重试同一批准",
  "Retry same availability request": "重试同一可用性请求",
  "Retry same cancellation": "重试同一取消",
  "Retry same close": "重试同一关闭",
  "Retry same close request": "重试同一关闭请求",
  "Retry same follow-up": "重试同一跟进",
  "Retry same host transfer": "重试同一主持人转让",
  "Retry same operation": "重试同一操作",
  "Retry same remake": "重试同一重做",
  "Retry same request": "重试同一请求",
  "Retry same serving request": "重试同一上桌请求",
  "Send it again": "再发一次",
  "Retry same session request": "重试同一会话请求",
  "Retry sending the approved refund": "重试发送已批准的退款",
  "Retry sending the same refund": "重试发送同一笔退款",
  "Retry start selling": "重试开始售卖",
  "Retry submit": "重试提交",
  "Retry the same request": "重试同一请求",
  "Return to Kitchen queue": "返回厨房队列",
  "Return to overview": "返回概览",
  "Return to workspace": "返回工作台",
  Review: "审核",
  "Review and post": "核对并过账",
  "Review and publication": "审核与发布",
  "Review comment (required to reject)": "审核意见（拒绝时必填）",
  "Review confirmed refund": "核对已确认的退款",
  "Review current follow-up": "查看当前跟进",
  "Review draft": "核对草稿",
  "Review draft {code}": "查看草稿 {code}",
  "Review pickup handoff": "核对取餐交付",
  "Review recipe cost and food safety before publication": "在发布前审核配方成本和食品安全",
  "Review unmatched charge": "核查未匹配的扣款",
  Reviewed: "已复核",
  "Reviews for {optionName}": "{optionName}的审核",
  "Reviews you cannot give as a second person": "你不能作为第二个人给出的审核",
  "Revise this recipe": "修订此配方",
  "Revise {name}": "修订{name}",
  Revision: "修订版",
  "Revision {revision}": "修订版 {revision}",
  "Revisions:": "修订版：",
  "Right now": "当前",
  Role: "角色",
  "Role actions": "角色操作",
  "Role administration is disabled.": "角色管理已停用。",
  "Role administration is unavailable": "角色管理暂不可用",
  "Role administration unavailable": "角色管理暂不可用",
  "Role and permission governance": "角色与权限管理",
  "Role code (lowercase, e.g. shift_lead)": "角色代码（小写，例如 shift_lead）",
  "Role editor": "角色编辑器",
  "Role name": "角色名称",
  "Role or permission": "角色或权限",
  Roles: "角色",
  "Roles and permissions": "角色与权限",
  "Roll back to an earlier release": "回滚到较早的版本",
  "Round cancelled · not paid. It wasn't paid (cancelled when its payment time ended, or by a manager), so it never went to the kitchen and its items went back to stock. Nothing was charged for it in the system.{value}":
    "本轮已取消 · 未付款。它没有付款（付款时间结束时自动取消，或由店长取消），因此从未发送到厨房，商品已退回库存。系统中没有为它收取任何费用。{value}",
  "Round cancelled. It never went to the kitchen and nobody was charged.":
    "这一轮已取消。它从未发送到厨房，也没有向任何人收费。",
  "Round cancelled. The customer's refund has started.": "这一轮已取消。顾客的退款已开始。",
  "Round {batchSequence} · Item {itemOrdinal}": "第 {batchSequence} 轮 · 第 {itemOrdinal} 项",
  "Round {roundNumber}": "第 {roundNumber} 轮",
  "Open the order to accept it": "打开订单去接单",
  " Not accepted yet: the guest has not paid for this round. Ask them to finish paying on their phone (their table page has a pay button). If they'd rather pay you, or their phone can't start the payment, take it below on the card machine or in cash; nothing is entered again.":
    " 尚未接单：顾客还没有为这一轮付款。请顾客在手机上完成付款（其桌台页面有付款按钮）。如果顾客想直接付给你，或手机无法开始付款，请在下方用刷卡机或现金收款，不用重新录入。",
  " Not accepted yet: the guest has not paid for this round. Ask them to finish paying on their phone (their table page has a pay button). If they'd rather pay staff, a staff member who takes orders can take it on this order, on the card machine or in cash.":
    " 尚未接单：顾客还没有为这一轮付款。请顾客在手机上完成付款（其桌台页面有付款按钮）。如果顾客想付给店员，能点单的店员可以在这张订单上用刷卡机或现金收款。",
  // Batch 80 (b78 live): said after a Chinese full stop, so no leading space in Chinese.
  " If they won't pay, cancel it below.": "如果顾客不付款，请在下方取消。",
  " If they won't pay, ask a manager to cancel it.": "如果顾客不付款，请店长取消。",
  " Don't prepare it yet: the guest's phone payment didn't go through, and nothing was charged on it. Take it below on the card machine or in cash. Unpaid, it is cancelled automatically and nobody is charged.":
    " 先不要制作：顾客的手机付款没有成功，没有扣款。请在下方用刷卡机或现金收款。一直不付款的话会自动取消，不向任何人收费。",
  "Take payment at the table": "在桌边收款",
  "Take {amount} in cash (rounded to 5 cents), count it, then record it here. The kitchen starts this round once it is recorded.":
    "收现金 {amount}（按 5 分取整），点清后在这里记录。记录后厨房才开始做这一轮。",
  "Includes the {tip} tip the guest chose on their phone.": "含顾客在手机上选的小费 {tip}。",
  "The guest's phone payment for this round didn't go through, and nothing was charged on it. Tell them you're taking it here; once it's recorded, their phone can't pay this round.":
    "顾客这一轮的手机付款没有成功，没有扣款。请告诉顾客由你在这里收款；记录后，顾客的手机就不能再为这一轮付款。",
  // Batch 72 (v15 b70 live): opening Take payment never touches the guest's phone payment.
  "The guest has this round's payment open on their phone. If they'd rather pay you here, stop the phone payment first so the round can't be paid twice. Their phone then can't pay this round.":
    "顾客的手机上正开着这一轮的付款。如果顾客想直接付给你，请先停止手机付款，避免这一轮被付两次。停止后，顾客的手机就不能再付这一轮。",
  "The guest's phone payment is stopped and nothing was charged on it. Take the payment here now; their phone can't pay this round any more.":
    "顾客的手机付款已停止，没有扣款。现在请在这里收款；顾客的手机已不能再付这一轮。",
  "The guest's phone payment for this round may still go through, so don't charge the card machine or take cash yet. Ask the guest to check their phone, then check again in a minute. If the card service stays down until the round's time to pay ends, a manager cancels the round after checking with the guest, then you enter it for the table and charge it on the card machine; a phone charge that still arrives is refunded automatically.":
    "顾客这一轮的手机付款可能还会成功，所以先不要刷卡，也不要收现金。请顾客看一下手机，一分钟后再查一次。如果到这一轮的付款时间结束时刷卡服务仍然不通，请店长先和顾客确认后取消这一轮，再由你为桌台点单并用刷卡机收款；之后如果手机扣款仍然到账，会自动退款。",
  "The guest already paid for this round on their phone. Don't charge it. The order list will update.":
    "顾客已在手机上为这一轮付款，不要再收款。订单列表会自动更新。",
  "The guest just paid for this round on their phone, so nothing was recorded here. If you charged the card machine for it, refund that charge on the machine.":
    "顾客刚在手机上为这一轮付了款，这里没有记录收款。如果刷卡机已为这一轮收款，请在刷卡机上退回这笔款。",
  "The guest's phone payment for this round is still going through, so nothing was recorded. Ask the guest and try again in a minute. If their phone payment goes through, refund any card machine charge on the machine.":
    "顾客这一轮的手机付款还在处理中，这里没有记录收款。请问一下顾客，一分钟后再试。如果顾客的手机付款成功了，请在刷卡机上退回刷卡机收的款。",
  "{minutes} min left: {names} {verb} paid. Ask the guest to finish paying on their phone, or take it on the card machine or in cash on the table's order, by {at}, or it is cancelled.":
    "还剩 {minutes} 分钟：{names}尚未付款。请在 {at} 前让顾客在手机上完成付款，或在本桌订单上用刷卡机或现金收款，否则会被取消。",
  "{names} {verb} paid yet. The guest pays on their phone (their table page has a pay button); unpaid at {at}, it is cancelled and nobody is charged. If they'd rather pay you, or their phone can't start the payment, take it on the card machine or in cash on the table's order; nothing is entered again.":
    "{names}尚未付款。顾客在手机上付款（其桌台页面有付款按钮）；到 {at} 仍未付款会被取消，不会向任何人收费。如果顾客想直接付给你，或手机无法开始付款，请在本桌订单上用刷卡机或现金收款，不用重新录入。",
  "Take payment on the table's order": "在本桌订单上收款",
  "Round {roundNumber} paid {waited} · accept it on the Orders page to send it to the kitchen":
    "第 {roundNumber} 轮 {waited}已付款 · 请在订单页接单以发送到厨房",
  "Round {roundNumber} paid just now · accept it on the Orders page to send it to the kitchen":
    "第 {roundNumber} 轮刚付款 · 请在订单页接单以发送到厨房",
  "Round {sequence}": "第 {sequence} 轮",
  "Round {sequence} cancellation refund": "第 {sequence} 轮取消退款",
  "Round {sequence} cancelled": "第 {sequence} 轮已取消",
  "Round {sequence}: ": "第 {sequence} 轮：",
  "Round {sequence}{value}": "第 {sequence} 轮{value}",
  "Rounds {value}": "第 {value} 轮",
  "Rounds: ": "轮次：",
  "Running long": "耗时较长",
  SKU: "SKU",
  SLA: "SLA",
  "Sales by day": "按天销售",
  "Sales by hour": "按小时销售",
  "Sales by order type": "按订单类型销售",
  "Sales by payment": "按付款方式销售",
  "Sales summary": "销售汇总",
  "Sales, open orders and exceptions for the day are not available in this release. Use Orders, Kitchen, Pickup and Exceptions from the menu.":
    "本版本暂不提供当天的销售、未完成订单和异常汇总。请使用菜单中的订单、厨房、取餐和异常。",
  "Same price on every product": "所有商品同一价格",
  Saskatchewan: "萨斯喀彻温省",
  Saturday: "星期六",
  Save: "保存",
  "Save PIN": "保存 PIN",
  "Save a draft, then two reviewers check cost and food safety before it can be published.":
    "保存草稿后，由两位审核人核对成本和食品安全，之后才能发布。",
  "Save an address below, then choose it for this draft.": "请在下方保存地址，然后为此草稿选择它。",
  "Save and submit for posting": "保存并提交过账",
  "Save both receipt styles above; each is offered here once it is saved.":
    "请先保存上面的两个收据样式；保存后会自动出现在这里供选择。",
  "Save change": "保存更改",
  "Save changes": "保存更改",
  "Save changes for review. Published hours remain active until a new configuration is published.":
    "保存更改以待审核。在发布新配置之前，已发布的营业时间保持有效。",
  "Save contact details below, then choose them for this draft.":
    "请在下方保存联系方式，然后为此草稿选择它。",
  "Save count": "保存盘点",
  "Save counts": "保存清点数",
  "Save draft": "保存草稿",
  "Save draft and Validate step require the WP-2192 server Command. Publish also requires a satisfied evidence gate.":
    "保存草稿和校验步骤需要 WP-2192 服务器命令。发布还需要满足证据门槛。",
  "Save hours draft": "保存营业时间草稿",
  "Save menu": "保存菜单",
  "Save name": "保存名字",
  "Save payment methods": "保存付款方式",
  "Save prices": "保存价格",
  "Save receipt and privacy details": "保存收据和隐私信息",
  "Orders cancelled and refunded in full": "已取消并全额退款的订单",
  "taken and given back": "已收款并已退回",
  "Refused by store": "门店已拒单",
  "Order {number} can't be shown here right now. The other orders are up to date. Tell the store's owner.":
    "{number} 号单暂时无法在这里显示。其他订单都是最新的。请告知店主。",
  "{count} orders can't be shown here right now. The other orders are up to date. Tell the store's owner.":
    "{count} 笔订单暂时无法在这里显示。其他订单都是最新的。请告知店主。",
  "Refuse and refund": "拒单并退款",
  "Refuse order {orderNumber}": "拒绝 {orderNumber} 号单",
  "Refuse round {sequence} of order {orderNumber}": "拒绝 {orderNumber} 号单的第 {sequence} 轮",
  "It was never accepted, so it hasn't reached the kitchen. The reason and your name are recorded.":
    "此单尚未接单，还没有进入厨房。原因和您的名字都会被记录。",
  "includes the cancelled orders above: the same money, not extra":
    "包含上面已取消的订单：是同一笔钱，不是另外的退款",
  "Business name on receipts": "收据上的商家名称",
  "The legal or operating name of the business that sells to your guests, as registered. Every receipt names it as the seller.":
    "向顾客销售的商家的法定名称或经营名称，与登记一致。每张收据都以它作为销售方。",
  "Enter the name of the business that sells to your guests (up to 200 characters).":
    "请输入向顾客销售的商家名称（最多 200 个字符）。",
  "Receipts cannot be issued at this store until these details are saved, even if every number stays empty.":
    "保存这些信息之前，本店无法开具收据；即使所有号码都留空也需要保存。",
  "Save setup draft": "存为草稿",
  "Save receipt draft": "保存收据草稿",
  "Save the changed template fields before submitting for review.":
    "提交审核前请先保存已更改的模板字段。",
  "Save the receipt layout and the fields every receipt must show; receipt templates are built from these styles. Saving them does not change customer receipts and does not mean a legal professional has approved them.":
    "保存收据版式以及每张收据必须显示的字段；收据模板以这些样式为基础。保存不会更改顾客收据，也不代表已经过法律专业人士批准。",
  "Save unfinished settings and continue later": "保存未完成的设置，稍后继续",
  "Save view": "保存视图",
  "Save your changes first.": "请先保存你的更改。",
  "Save {label}": "保存{label}",
  "Save {length} price{value}": "保存 {length} 个价格",
  "Save {value} configuration": "保存{value}配置",
  "Saved as {seconds}. It stays as saved unless you change it here.":
    "已保存为 {seconds}。除非你在此更改，否则保持已保存的值。",
  "Saved by {authorLabel} on": "由{authorLabel}保存于",
  "Saved classification retained": "保留已保存的税类",
  "Saved draft": "已保存的草稿",
  "Saved draft validated.": "已保存的草稿已通过校验。",
  "Saved layout revision {revision}": "已保存的版式修订版 {revision}",
  "Saved layout selection (retained)": "已保存的版式选择（保留）",
  "Saved payment rules, version {revision}. Card payments still need the payment provider account to be set up.":
    "已保存的付款规则，版本 {revision}。刷卡付款仍需要设置支付方账户。",
  "Saved style confirmed.": "已保存的样式已确认。",
  "Saved required fields revision {revision}": "已保存的必备字段修订版 {revision}",
  "Saved required fields selection (retained)": "已保存的必备字段选择（保留）",
  "Saved revision {revision}.": "已保存修订版 {revision}。",
  "Saved revision {revision}. Business validation has not been completed.":
    "已保存修订版 {revision}。业务校验尚未完成。",
  "Saved special dates are kept. Holidays and special hours are changed in Hours & ordering.":
    '已保存的特殊日期会保留。节假日和特殊营业时间在"营业时间与点单"中更改。',
  "Saved special-date hours": "已保存的特殊日期营业时间",
  "Saved receipt draft confirmed. Publication has not been evaluated.":
    "已确认保存收据草稿。尚未评估发布。",
  "Saved templates": "已保存的模板",
  "Saved {locale} template, draft {revision}. {value}":
    "已保存 {locale} 模板，草稿 {revision}。{value}",
  "Saved, not on any product yet — customers cannot choose it until you add it to a product and publish a menu with that product.":
    "已保存，尚未用于任何商品 — 在你将它添加到商品并发布含该商品的菜单之前，顾客无法选择。",
  "Saved.": "已保存。",
  "Saved. Receipts issued from now on show these details; receipts already issued are not changed.":
    "已保存。从现在起开出的收据会显示这些信息；已开出的收据不会更改。",
  "Saved. Two reviewers (cost and food safety) can now approve it.":
    "已保存。现在两位审核人（成本和食品安全）可以批准。",
  "Saving a draft does not change the live Store.": "保存草稿不会更改当前门店。",
  "Saving applies this to every size's recipe{value}; reviewers see the result for each size.":
    "保存会应用到每个规格的配方{value}；审核人会看到每个规格的结果。",
  "Saving service change…": "正在保存服务更改…",
  "Saving the draft again starts the reviews over for the new version.":
    "再次保存草稿会让新版本的审核重新开始。",
  "Saving these rules does not turn on card payments by itself: the payment provider account must be set up, and the rules approved and published.":
    "仅保存这些规则不会开启刷卡付款：还需设置支付方账户，并批准和发布这些规则。",
  "Saving…": "正在保存…",
  Schedule: "时段",
  "Schedule an effective period": "计划生效时段",
  "Schedule report": "计划报表",
  Scope: "范围",
  "Scope changed": "范围已变更",
  "Screen kept on": "屏幕保持常亮",
  Search: "搜索",
  "Search name, code, or authorized address": "搜索名称、代码或已授权的地址",
  "Search permissions": "搜索权限",
  "Search tables": "搜索桌台",
  Seated: "有客",
  "Seated · open {open}{suffix}": "有客 · 已开台 {open}{suffix}",
  "Seated{suffix}": "有客{suffix}",
  "Seats {capacity}": "{capacity} 座",
  "Section closed": "区域已关闭",
  "Section name": "分区名称",
  "Section {value}": "分区 {value}",
  "See Orders": "查看订单",
  "See rates in Tax review": '在"税务核对"中查看税率',
  "Select a participant": "选择参与者",
  "Select a reason": "选择原因",
  "Select a table to review its current state and available session action.":
    "选中一张桌台以查看其当前状态和可执行的会话操作。",
  "Select an employee": "选择员工",
  "Select the items to cancel.": "请选择要取消的商品。",
  "Select this Store": "选择此门店",
  "Select this Store in your workspace before changing service.":
    "更改服务前，请先在工作台中选择此门店。",
  "Select what you checked": "选择你核对了什么",
  "Select {stableLabel}": "选择 {stableLabel}",
  "Selected modes are draft settings until validated and published.":
    "在校验并发布之前，所选方式都是草稿设置。",
  "Selected saved template": "所选的已保存模板",
  "Selected table details": "所选桌台详情",
  "Selection changed locally. Save the setup draft to keep it.":
    "已在本地更改所选。请存为草稿以保留它。",
  Selling: "在售",
  "Selling started.": "已开始售卖。",
  "Semi-finished (prepared in store)": "半成品（店内制备）",
  SemiFinished: "半成品",
  "Send approved refund": "发送已批准的退款",
  "Send back for recount": "退回重新清点",
  "Send invitation": "发送邀请",
  "Send order": "发送订单",
  "Send remake": "发送重做",
  "Sending gives this order its own join code, so a join code you handed out that hasn't been used yet stops working. Guests already at the table stay joined.":
    "发送后这桌会换一个新的入桌码：之前发出还没用的码会失效，已在桌的客人不受影响。",
  "Sending remake": "正在发送重做",
  "Sending…": "正在发送…",
  Sent: "已发送",
  "Sent and paid: {totalMinor} with tax and tip.": "已发送并已付款：{totalMinor}，含税和小费。",
  "Sent for approval": "已提交审批",
  "Sent for approval. An Owner will review and approve it; you’ll see it here once it is published.":
    "已提交审批。店主会审核并批准；发布后你会在这里看到。",
  "Sent for approval. Another person with approval access must approve it before it is published.":
    "已提交审批。发布前需由另一位有审批权限的人批准。",
  "Sent for approval. Another person with approval access must approve it. If you run the Store alone, turn on sole operator in Approvals to approve it yourself.":
    '已提交审批。需由另一位有审批权限的人批准。如果你独自经营门店，请在门店设置中开启"独立经营者"以自行批准。',
  "Sent for approval. You are the sole operator: you can approve it yourself below, then publish it.":
    "已提交审批。你是独立经营者：可以在下方自行批准，然后发布。",
  "Code sent to customer": "取餐码已发给顾客",
  "Sent to the kitchen": "已发送到厨房",
  "Sent — the card provider has not answered yet. The amount stays set aside until it answers; open the payment to check its answer.":
    "已发送 — 发卡方尚未回复。回复前这笔金额会一直保留；打开付款查看其回复。",
  "Sent — waiting for the card provider's answer.": "已发送 — 等待发卡方回复。",
  "Sent, not paid yet": "已发送，尚未付款",
  "Sent. Charge {totalMinor} with tax and tip on the card machine.":
    "已发送。请在刷卡机上收款 {totalMinor}，含税和小费。",
  "Serve all {length} ready items": "将 {length} 项可上桌的全部上桌",
  "Serve ready items": "上桌已做好的商品",
  "Serve the first {length} of {length2} ready items":
    "先上桌 {length2} 项可上桌中的前 {length} 项",
  Served: "已上桌",
  "Served or picked up": "已上桌或已取餐",
  Service: "服务",
  "Service change saved. Refreshing status…": "服务更改已保存。正在刷新状态…",
  "Service charge": "服务费",
  "Service charges": "服务费",
  "Service controls": "服务控制",
  "Service modes": "服务方式",
  "Service modes are not configured.": "未配置服务方式。",
  "Serving could not be confirmed": "上桌未能确认",
  "Serving progress unavailable. Check your connection and refresh.":
    "上桌进度暂不可用。请检查网络后刷新。",
  "Serving was not confirmed. Refresh progress to check current quantities, table and permissions.":
    "上桌未确认。请刷新进度，检查当前数量、桌台和权限。",
  Session: "会话",
  "The table was not closed. Refresh, then check its orders, payments and open problems.":
    "这桌没有关台。请刷新，然后查看这桌的订单、付款和未解决的问题。",
  Set: "设置",
  "Set (see Tax review)": '已设置（见"税务核对"）',
  "Set a PIN to switch quickly on this store's shared tablets.":
    "设置 PIN，以便在本店的共享平板上快速换人。",
  "Set up Store stock": "设置门店库存",
  "Set up by": "设置人",
  "Set up on": "设置于",
  "Set up stock locations": "设置库位",
  "Set up the Brand’s tax classifications": "设置品牌的税类",
  "Set up the Store's stock locations first.": "请先设置门店的库位。",
  "Set up this tablet for staff PINs": "将这台平板设置为员工 PIN 平板",
  "Set your PIN": "设置你的 PIN",
  "Sets this approved version aside unpublished and opens a copy to edit; it must be submitted and approved again.":
    "将此已批准的版本搁置不发布，并打开一个副本进行编辑；它必须重新提交并批准。",
  "Setting could not be loaded": "无法加载设置",
  "Setting up…": "正在设置…",
  "Settings from the live Store": "来自当前门店的设置",
  "Settings not set yet": "尚未设置的设置",
  "Settled · the day's totals match the provider statement": "已结算 · 当天合计与支付方对账单一致",
  Settlement: "结算",
  "Settlement difference · the day's totals differ from the provider statement":
    "结算差异 · 当天合计与支付方对账单不一致",
  "Settlement for the last closed day": "最近已关闭营业日的结算",
  "Settlement for {businessDate}": "{businessDate} 的结算",
  "Settlement run {completedAt}{value}": "结算运行 {completedAt}{value}",
  "Settlement unavailable": "结算暂不可用",
  "Setup draft saved. These settings have not been validated or published.":
    "设置草稿已保存，还没有检查或发布。",
  "Setup steps": "设置步骤",
  Severity: "严重程度",
  "Share this one-time code with the party at this table.": "把这个一次性码告诉这桌客人。",
  "Shared store tablet": "门店共享平板",
  "Shared tablets": "共享平板",
  "Shared tablets & PINs": "共享平板与 PIN",
  "Shared tablets and PINs couldn't be loaded. Try again in a moment.":
    "无法加载共享平板和 PIN。请稍后重试。",
  Shelf: "取餐架",
  "Shelf life (days){value}": "保质期（天）{value}",
  Show: "显示",
  "Show follow-up history": "显示跟进记录",
  "Show older resolved exceptions": "显示较早的已解决异常",
  "Show these orders": "显示这些订单",
  "Show {firstBusinessDate}": "显示 {firstBusinessDate}",
  "Showing the latest {length} of {differenceCount} payments.":
    "显示 {differenceCount} 笔付款中最近的 {length} 笔。",
  "Shown in Settlement": "在结算中显示",
  "Shown to customers under the product name. Plain text, up to {description} characters.":
    "显示在商品名称下方。纯文本，最多 {description} 个字符。",
  "Shown to your team so everyone can see who did what.": "会显示给你的团队，让大家知道是谁做的。",
  "Sign in": "登录",
  "Sign in again": "重新登录",
  "Sign in again at {at}.": "请在 {at} 重新登录。",
  "Sign in and select a Store to continue.": "请登录并选择门店以继续。",
  "Sign in required": "需要登录",
  "This store is not open on BOP": "这家店目前在 BOP 上没有开通",
  "BOP has paused or closed this store or business, so its screens can't open. Contact BOP support to find out why or to reopen it.":
    "BOP 已暂停或关闭这家店或这个商户，所以页面打不开。请联系 BOP 客服了解原因或重新开通。",
  "Sign out": "退出登录",
  "Sign in to manage this store's shared tablets and staff PINs.":
    "登录后管理本店的共享平板和员工 PIN。",
  "Sign in to open your Store workspace.": "登录以打开你的门店工作台。",
  "Sign in to the kitchen display": "登录厨房屏",
  "Sign in with your account": "用你的账号登录",
  "Sign out and sign in with your account": "退出并用你的账号登录",
  "Sign-in check": "登录检查",
  "Sign-in ending": "登录即将结束",
  "Sign-in was cancelled.": "登录已取消。",
  "Sign-out did not finish. Try again.": "退出未完成。请重试。",
  "Signed in with PIN. Refunds, price changes and staff changes need your authenticator code or a full sign-in.":
    "已用 PIN 登录。退款、价格更改和员工更改需要你的验证器验证码或完整登录。",
  "Signing in again isn't available right now, so nothing was changed. Try again in a few minutes; if it keeps happening, tell your manager.":
    "目前无法重新登录，因此没有做任何更改。请几分钟后重试；如果一直如此，请告诉店长。",
  "Signing in isn't available right now. Staff who are already signed in can keep working, and a shared store tablet still switches staff with a PIN. Try again in a few minutes; if it keeps happening, tell your manager so they can contact BOP support.":
    "目前无法登录。已登录的员工可以继续工作，门店共享平板仍可用 PIN 换人。请几分钟后重试；如果一直如此，请告诉店长，让他们联系 BOP 支持。",
  "Signing in {name}…": "正在为{name}登录…",
  "Signing out soon": "即将退出登录",
  "Signing out…": "正在退出…",
  "Since {raisedAt}": "自 {raisedAt} 起",
  "Six-digit code": "六位验证码",
  Size: "规格",
  "Size code": "规格代码",
  "Size name": "规格名称",
  "Size {value} Chinese name": "规格 {value} 中文名称",
  "Size {value} code": "规格 {value} 代码",
  "Size {value} name": "规格 {value} 名称",
  Sizes: "规格",
  "Sizes selling": "在售规格",
  "Skip to main content": "跳到主要内容",
  "Slip reference (optional)": "签购单参考号（可选）",
  Sold: "售出",
  "Not available now": "现在不供应",
  "{set} needs a choice guests start with on {dishes}. Tick “Default” on another offered choice, then save. Nothing was saved.":
    "{dishes}的“{set}”必须有一个默认选项。请把另一个在供应的选项设为默认，再保存。这次没有保存。",
  "This changes what {dishes} start with. Ask someone who can edit dishes to save it. Nothing was saved.":
    "这会改变{dishes}的默认选项。请让能修改菜品的人来保存。这次没有保存。",
  "{dishes} now start with no choice. List the menu to show it to guests.":
    "{dishes}现在没有默认选项。上架菜单后客人才看到。",
  "{dishes} now start with {option}. List the menu to show it to guests.":
    "{dishes}现在默认选“{option}”。上架菜单后客人才看到。",
  "Guests start with {option} on {dishes}. While {option} isn't offered, guests see it greyed out and choose another choice themselves. You can still list the menu. Tick Offered again when it's back: guests start with it again, with nothing to list.":
    "{dishes}默认选“{option}”。停供期间，客人看到“{option}”是灰色的，要自己另选；菜单照常可以上架。恢复后再勾选“提供”，客人又会默认选它，不用重新上架。",
  "{dishes} will no longer start with {option}. Guests see the change after you list the menu.":
    "{dishes}将不再默认选“{option}”，上架菜单后客人看到。",
  "What this changes": "这次修改会影响",
  "Sold out": "售罄",
  "Sold out for the rest of today": "今天余下时间售罄",
  "Sold out to guests (stock)": "对顾客售罄（库存）",
  "Sold out to guests (choices)": "对顾客售罄（必选项已售罄）",
  "Guests and the kitchen see the dish's allergens from the new recipe at once, with those listed. List the menu again to make them the reviewed list.":
    "客人和厨房会马上看到新配方的过敏原（连同已上架的）。请重新上架菜单，让它成为审核过的清单。",
  "A recipe changed what some dishes contain. Guests and the kitchen already see those allergens with the listed ones; list the menu to make them the reviewed list.":
    "配方改变了部分菜品的成分。客人和厨房已经能看到这些过敏原（连同已上架的）；请上架菜单，让它成为审核过的清单。",
  "Allergens changed since this menu was listed. Guests see them now; list the menu again to make it the reviewed list.":
    "上架后过敏原改了。客人现在已能看到；请重新上架，让它成为审核过的清单。",
  "Every choice of a group guests must choose from is sold out here. Bring one back under Extras and choices.":
    "顾客必须选的一组里，本店每一项都售罄了。请在“加料和选项”里恢复其中一项。",
  "Sold out today": "今天售罄",
  "Sold out until brought back": "售罄，直到恢复供应",
  "Sold out until further notice": "售罄直至另行通知",
  "Sold out until {until}": "售罄至 {until}",
  "Sole operator": "独立经营者",
  "Sole operator is not in effect for you now (it is off, or someone else also holds Owner access here), so another person with Owner access must approve this. Recover the request, then refresh.":
    '"独立经营者"目前对你不生效（已关闭，或这里还有其他人拥有店主权限），因此需由另一位有店主权限的人批准。请恢复请求，然后刷新。',
  "Sole operator is not in effect for you now, so another person with Owner access must approve this.":
    '"独立经营者"目前对你不生效，因此需由另一位有店主权限的人批准。',
  "Sole operator is off, so another person with Owner access must approve this template. If you run the business on your own, the brand owner can turn on Sole operator in Store setup; then approve it again.":
    '"独立经营者"已关闭，因此需要另一位有店主权限的人批准此模板。如果你独自经营，品牌所有者可以在门店设置中开启"独立经营者"，然后再批准一次。',
  "Sole operator is off, so another person with Owner access must approve this. If you run this business on your own, turn on Sole operator in Store setup, then approve again.":
    '"独立经营者"已关闭，因此需由另一位有店主权限的人批准。如果你独自经营，请在门店设置中开启"独立经营者"，然后再次批准。',
  "Sole operator is off, so another person with Owner access must approve this. Recover the request. If you run this business on your own, turn on Sole operator in Store setup, then approve again.":
    '"独立经营者"已关闭，因此需由另一位有店主权限的人批准。请恢复请求。如果你独自经营，请在门店设置中开启"独立经营者"，然后再次批准。',
  "Sole operator is on and you are the only person who holds price approval, so you may publish your own draft after checking it and verifying it is you.":
    '"独立经营者"已开启且你是唯一持有价格审批权限的人，因此核对并验证身份后可以发布你自己的草稿。',
  "Sole operator is on, but {gate} also {value} {permissionName}, so they must approve this.":
    '"独立经营者"已开启，但{gate}也{value}{permissionName}，因此需要由其批准。',
  "Sole operator setting could not be confirmed": '"独立经营者"设置未能确认',
  "Sole operator turned off.": '已关闭"独立经营者"。',
  "Sole operator turned on.": '已开启"独立经营者"。',
  "Some checks above still need attention.": "上面有些检查仍需要处理。",
  "Some edited times or wait values need correction before saving.":
    "有些已编辑的时间或等待值需要先修正才能保存。",
  "Some items haven't been served or cancelled yet. Mark them served or cancel them on the Orders page.":
    "部分商品尚未上桌或取消。请在订单页标记上桌或取消。",
  "Some items on this Store's menu have no price in this book for pickup or dine-in. Price them first.":
    "本店菜单上有些商品在此价目表中没有自取或堂食价格。请先为它们定价。",
  "Some items on this menu have no tax rate for one of its order types at this Store (see Tax review), so their price could not be quoted. Fix the product's tax class or the Store's tax configuration, then submit again.":
    '此菜单上有些商品在本店的某种订单类型下没有税率（见"税务核对"），因此无法报价。请修正商品的税类或门店的税务配置，然后重新提交。',
  "Some options on this menu's items have no published price, so customers could not order them. Set and publish them under Option prices, then submit again.":
    '此菜单上商品的有些选项没有已发布的价格，因此顾客无法点。请在"选项价格"中设置并发布，然后重新提交。',
  "Some options on this menu's items have no published recipe change (what they do to stock, kitchen and allergens). Set, review and publish them under Option recipes, then submit again.":
    '此菜单上商品的有些选项没有已发布的配方更改（对库存、厨房和过敏原的影响）。请在"选项配方"中设置、审核并发布，然后重新提交。',
  "Some values are not valid. Check the code, name and tracking settings.":
    "有些值无效。请检查代码、名称和跟踪设置。",
  "Some values are not valid. Codes use capital letters, digits, - or _.":
    "有些值无效。代码只能使用大写字母、数字、- 或 _。",
  "Someone changed these details since you opened this page. They have been reloaded — check them and save again.":
    "你打开此页面后有人更改了这些信息。已重新加载 — 请核对后再保存。",
  "Someone collecting for them": "代他人取餐",
  "Someone else": "其他人",
  "Someone else also holds Owner access at this Store, so they must approve this change.":
    "本门店还有其他人拥有店主权限，因此需要由其批准此更改。",
  "Someone else also holds Owner access to this Store, so they must approve this template. Your approval was not recorded.":
    "本门店还有其他人拥有店主权限，因此需要由其批准此模板。你的批准没有记录。",
  "Someone else can now approve": "现在有其他人可以批准",
  "Someone else changed the list. Reload to see the latest list, then try again.":
    "有人更改了列表。请重新加载以查看最新列表，然后重试。",
  "Someone else changed this count meanwhile. Reload the page and check it before trying again.":
    "有人在此期间更改了这次盘点。请重新加载页面并核对后再试。",
  "Someone else changed this follow-up. Review it again before trying again.":
    "有人更改了此跟进。重试前请重新查看。",
  "Someone else has requested a role for this person. Ask an administrator who may approve roles to reject it, or to remove the person.":
    "已有其他人为此人申请了角色。请有权批准角色的管理员拒绝它，或移除此人。",
  "Someone else holds refund approval at this store, so they must approve your request.":
    "本店还有其他人持有退款批准权限，因此需要由其批准你的申请。",
  "Someone else now also holds recipe review, so another person must review. Refresh to see who.":
    "现在另有一人也持有配方审核权限，因此需要由另一个人审核。请刷新查看是谁。",
  "Someone else now also holds refund approval at this store, so they must approve this refund. See Sole operator in Store setup.":
    '现在本店另有一人也持有退款批准权限，因此需要由其批准这笔退款。见门店设置中的"独立经营者"。',
  "Someone else now holds allergen list approval, so they must approve this list. Refresh to see who.":
    "现在由另一位人员持有过敏原清单审批权限，需由其批准这份清单。请刷新查看是谁。",
  "Someone else now holds menu approval, so they must approve this version. Refresh to see who.":
    "现在由另一人持有菜单审批权限，需由其批准此版本。请刷新查看是谁。",
  "Someone else now holds price approval, so they must publish these prices. Refresh to see who.":
    "现在由另一人持有价格审批权限，需由其发布这些价格。请刷新查看是谁。",
  "Someone else now holds price approval, so they must publish this. Refresh to see who.":
    "现在由另一人持有价格审批权限，需由其发布。请刷新查看是谁。",
  "Someone else's change to this Store's configuration is still waiting. It must be approved and published, or withdrawn or declined, before another change can be saved. Ask an Owner.":
    "其他人对本门店配置的更改仍在等待。在保存另一项更改之前，它必须被批准并发布，或被撤回或拒绝。请找店主。",
  "Someone else's configuration change is still waiting, so nothing was created. Recover the request; then it must be approved and published, or declined, first.":
    "其他人的配置更改仍在等待，因此没有创建任何内容。请恢复请求；之后需要先批准并发布，或拒绝它。",
  "Someone else's configuration change is still waiting. It must be approved and published, or declined, before a new configuration can be created.":
    "其他人的配置更改仍在等待。在创建新配置之前，它必须被批准并发布，或被拒绝。",
  "Someone holding allergen list approval must record and approve it.":
    "需由有过敏原清单审批权限的人记录并批准。",
  "Someone published new details since you opened this page. They have been reloaded — check them and publish again.":
    "你打开此页面后有人发布了新的信息。已重新加载 — 请核对后再发布。",
  "Someone who manages item availability can offer them. ": "管理商品供应的人可以提供它们。",
  "Something in it is not right": "其中有些内容不对",
  "Something on this order still needs attention. Check the order on the Orders page.":
    "这笔订单还有需要处理的事项。请在订单页查看该订单。",
  "Something went wrong": "出错了",
  "Sound turns back on at your next tap on this screen.": "声音会在你下次点这块屏幕时重新打开。",
  "Sound is off. New orders will not ring on this screen.":
    "声音已关闭，新订单在这块屏幕上不会响铃。",
  "Unsaved changes on this device": "本机有未保存的改动",
  "Changes made earlier on this device were not brought back, because the menu has been saved since. Check the menu below and make them again if they are still needed.":
    "本机之前的改动没有恢复，因为菜单之后已被保存过。请检查下面的菜单，如仍需要请重新修改。",
  "Changes to this menu made on this device were not saved. Last change:":
    "本机对这个菜单的改动还没有保存。最后修改：",
  "Bring back unsaved changes": "恢复未保存的改动",
  "Discard them": "不要了",
  "Drag to move this section": "拖动以移动这个分区",
  "Drag to move this item": "拖动以移动这个菜品",
  "Move {skuReference} to the top": "置顶{skuReference}",
  "Move {skuReference} to the bottom": "置底{skuReference}",
  "Move section to the top": "置顶分区",
  "Move section down": "下移分区",
  "Move section to the bottom": "置底分区",
  "Unsaved changes — kept on this device until you save.": "有未保存的改动，保存前会暂存在本机。",
  OK: "好的",
  "{count} waiting": "{count} 项待处理",
  "Refunds waiting for approval": "待批准的退款",
  "Nothing waiting": "没有待处理的",
  "{count} to approve": "{count} 项待批准",
  "{count} approved, not sent yet": "{count} 项已批准、尚未发出",
  "Review approvals": "去审批",
  "Ready to pay": "可以买单",
  "A problem with their order": "所点的菜有问题",
  "Not sent to the kitchen": "没送到厨房",
  "Order these for table {stableLabel}": "为桌台 {stableLabel} 点这些菜",
  "A question": "有问题想问",
  "Water, cutlery, napkins": "水、餐具、纸巾",
  "Guest asked for staff just now · {reason}": "客人刚刚请店员过去 · {reason}",
  "Guest asked for staff {minutes} min ago · {reason}":
    "客人 {minutes} 分钟前请店员过去 · {reason}",
  "Table {table}: marked as handled.": "{table} 号桌：已标记为处理。",
  "Table {table}: not confirmed. Check the connection and try again.":
    "{table} 号桌：未确认。请检查网络后重试。",
  "Guests asking for staff": "请店员过去的桌",
  "Table {table}": "{table} 号桌",
  Handled: "已处理",
  "Sound off": "声音关",
  "Sound on": "声音开",
  Source: "来源",
  "Source as of": "数据截至",
  "Source changed": "来源已变更",
  "Source changed. Refresh before trying again.": "内容已被更改。请刷新后再试。",
  "Special hours": "特殊营业时间",
  "Spot check": "抽查",
  "St. John’s, Newfoundland and Labrador": "圣约翰斯，纽芬兰与拉布拉多省",
  Staff: "员工",
  "Staff PIN request was not completed": "员工 PIN 请求未完成",
  "Staff PINs": "员工 PIN",
  "Staff administration is unavailable": "员工管理暂不可用",
  "Staff can then switch to themselves here with their 6-digit PIN. Refunds, price and staff changes still need a full sign-in. Do this on the shared tablet itself, not on a personal phone or computer.":
    "之后员工可以在这里用 6 位 PIN 换成自己。退款、价格和员工更改仍需要完整登录。请在共享平板本身上操作，不要在个人手机或电脑上操作。",
  "Staff member": "员工",
  "Staff sign-in": "员工登录",
  "Interac on the store terminal": "门店刷卡机 Interac",
  "Card on the store terminal": "门店刷卡机刷卡",
  "Staff unavailable": "员工暂不可用",
  "Stale data · refresh before relying on operational status.":
    "数据可能已过时 · 依赖运营状态前请先刷新。",
  "Standard cost": "标准成本",
  "Standard cost of the yield (inventory items): ${value}": "产出的标准成本（库存品项）：${value}",
  "Standard cost per unit": "单位标准成本",
  "Standard cost per {unit} ($)": "每{unit}标准成本（$）",
  "Standard fields supported by the saved digital receipt layout. No actual order or payment details are shown.":
    "已保存的电子收据版式支持的标准字段。不显示任何真实的订单或付款信息。",
  "Standard receipt field preview": "标准收据字段预览",
  Start: "开始",
  "Start a Kitchen work item": "开始厨房工作项",
  "Start a count": "开始盘点",
  "Start a new dining session for this party.": "为这桌客人开始新的堂食会话。",
  "Start a revision": "开始修订",
  "Start a session when a party sits down and give them the join code. Their orders and payments are on the Orders page.":
    "客人入座时开台，客人扫桌上的二维码加入。他们的订单和付款在订单页。",
  "Start count": "开始盘点",
  "Start counting": "开始清点",
  "Start dining session": "开始堂食会话",
  "Start from": "起始",
  "Start kitchen display": "启动厨房屏",
  "Sign out and start kitchen display": "退出并启动厨房屏",
  "Start opening count": "开始期初盘点",
  "Start remake": "开始重做",
  "Start selling": "开始售卖",
  "Start {value}": "开始 {value}",
  "Start, join, move and regenerate dining sessions": "开始、加入、移动和重新生成堂食会话",
  "Start, progress and completion times are not recorded on this screen yet.":
    "此屏幕尚未记录开始、进度和完成时间。",
  Started: "已开始",
  "Started {startedAt}. If guests or staff screens still can’t order after {expiresAt}, this page shows an urgent alert.":
    "开始于 {startedAt}。如果 {expiresAt} 后顾客或员工屏幕仍无法点单，这个页面会显示紧急提醒。",
  "Starts at (Store time)": "开始时间（门店时间）",
  "State differs": "状态不一致",
  Statement: "对账单",
  Station: "工位",
  "Station {value}": "工位 {value}",
  Status: "状态",
  "Status being updated": "状态更新中",
  "Status not loaded · refresh": "状态未加载 · 请刷新",
  "Stay signed in": "保持登录",
  "Staying signed in…": "正在保持登录…",
  "Step {value}": "步骤 {value}",
  "Step {value}: {instruction} — {value2} min, {value3}{value4}":
    "步骤 {value}：{instruction} — {value2} 分钟，{value3}{value4}",
  "Still needed: {value} review, by someone who holds recipe review{value2}{value3}":
    "仍需要：{value}审核，由持有配方审核权限的人{value2}{value3}",
  "Still open": "还没结束",
  "Still open from an earlier day and holding ingredients that cannot be sold. Make it and hand it over if the guest comes back; otherwise cancel it — the guest is refunded and the ingredients go back into stock.":
    "较早营业日仍未关闭，并占用着不能售卖的配料。如果顾客回来，请制作并交付；否则请取消 — 顾客会获得退款，配料退回库存。",
  "Still open from an earlier day and holding ingredients that cannot be sold. Serve it, or cancel the round — the guest is refunded and the ingredients go back into stock.":
    "较早营业日仍未关闭，并占用着不能售卖的配料。请上桌，或取消这一轮 — 顾客会获得退款，配料退回库存。",
  "Still open from an earlier day: the kitchen started it, and its ingredients stay set aside until it is done. Finish and hand it over, or mark it done on the kitchen board.":
    "较早营业日仍未关闭：厨房已开始制作，配料会一直保留到制作完成。请完成并交付，或在厨房看板上标记完成。",
  "Still there?": "还在吗？",
  "Stock count": "盘点",
  "Stock count · {value}": "盘点 · {value}",
  "Stock counts": "盘点",
  "Stock counts are unavailable": "盘点暂不可用",
  "Stock from the highlighted line has already been used or reserved; void is not possible. Record an adjustment or waste instead.":
    "高亮行的库存已被使用或预留；不能作废。请改为记录调整或报损。",
  "Stock has already been recorded for the highlighted line, so it cannot receive an opening balance.":
    "高亮行已记录过库存，不能再设期初余额。",
  "Stock has been recorded for this item, so its base unit cannot change and tracking changes need a migration plan.":
    "此品项已有库存记录，因此其基本单位不能更改，跟踪方式的更改需要迁移计划。",
  "Stock is kept by location. Start with the Store and its main storage location; add fridges, freezers or a bar afterwards.":
    "库存按库位记录。先设置门店及其主存放位置；之后再添加冰箱、冷柜或吧台。",
  "Stock is still held, reserved or expected at this location. Move or count it out first.":
    "这个库位仍有库存、预留或待到货。请先移走或盘出。",
  "Stock locations": "库位",
  "Stock locations are unavailable": "库位暂不可用",
  "Stock moved on the highlighted lines after they were counted (sales, receipts or waste). Send the count back; the counter refreshes those lines and counts them again.":
    "高亮的行在清点后库存有变动（销售、收货或报损）。请退回盘点；清点人会刷新这些行并重新清点。",
  "Stock moved on {value} since counting started (sales, deliveries or waste). Refresh them and count them again.":
    "自开始清点以来，{value}的库存有变动（销售、收货或报损）。请刷新后重新清点。",
  "Stock was short — count these items": "库存不足 — 请清点这些品项",
  "Stop offering": "停止提供",
  "Stop using as default": "不再作为默认",
  "Stop using {name} as the default": "不再将{name}作为默认",
  Store: "门店",
  "Store Manager": "店长",
  "Store address": "门店地址",
  "Store administration is unavailable": "门店管理暂不可用",
  "Store capabilities unavailable": "门店功能暂不可用",
  "Store card machine": "门店刷卡机",
  "Store configuration": "门店配置",
  "Store configuration cannot be loaded or changed while the owning source is offline.":
    "数据所属来源离线时，无法加载或更改门店配置。",
  "Store configuration could not be loaded. Try again; any request still waiting is kept.":
    "无法加载门店配置。请重试；仍在等待的请求会保留。",
  "Store configuration operation history": "门店配置操作记录",
  "Store configuration publication": "门店配置发布",
  "Store configuration publication is not offered": "不提供门店配置发布",
  "Store contact": "门店联系方式",
  "Store detail": "门店详情",
  "Store error": "门店失误",
  "Store mistake": "门店失误",
  "Store name and address": "门店名称和地址",
  "Store name and contact details are unavailable": "门店名称和联系方式暂不可用",
  "Store name customers see": "店名",
  "Store name customers see ({locale})": "店名（{locale}）",
  "Store overview": "门店概览",
  "Store payment rules": "门店付款规则",
  "Store service controls": "门店服务控制",
  "Store setup": "门店设置",
  "Store setup could not be confirmed": "门店设置未能确认",
  "Store setup has changes that are not published yet. Ask the Owner to publish or finish them in Store setup first.":
    "门店设置有尚未发布的更改。请店主先在门店设置中发布或完成它们。",
  "Store setup unavailable": "门店设置暂不可用",
  "Store staff and roles": "门店员工与角色",
  "Store status": "门店状态",
  "Store stock site name": "门店库存点名称",
  "Store switch failed. Your previous Store is unchanged.": "切换门店失败。你之前的门店不变。",
  "Couldn't switch to this store. Try again, or ask the brand owner to check your access there.":
    "没能切换到这家店。请重试，或请品牌店主检查你在那里的权限。",
  "Store system": "门店系统",
  "Store unavailable": "门店暂不可用",
  "Store workspace": "门店工作台",
  "Store · {lifecycle}": "门店 · {lifecycle}",
  Stores: "门店",
  "Street address": "街道地址",
  "Sub-recipe": "子配方",
  "Submit Store live-gate evidence": "提交门店上线检查证据",
  "Submit a Menu version for review": "提交菜单版本审核",
  "Submit an Option Set for review": "提交选项组审核",
  "Submit configuration for review": "提交配置审核",
  "Submit drafts for review": "提交草稿审核",
  "Submit for approval": "提交审批",
  "Submit for review": "提交审核",
  "Submit saved draft": "提交已保存的草稿",
  "Submit template for review": "提交模板审核",
  Submitted: "已提交",
  "Submitted by {value}": "由 {value} 提交",
  "Submitted for review": "已提交审核",
  "Submitted for review.": "已提交审核。",
  "Submitted. Another manager reviews and posts the differences.":
    "已提交。另一位店长会审核并过账差异。",
  "Submitting Kitchen action": "正在提交厨房操作",
  "Submitting fixes this version and checks each item's recipe allergens against the Brand allergen list; someone else then approves it.{value}":
    "提交会固定此版本，并对照品牌过敏原清单检查每件商品配方中的过敏原；之后由另一人批准。{value}",
  "Submitting…": "正在提交…",
  Subtotal: "小计",
  "Subtotal (before tax and tip)": "小计（不含税和小费）",
  Sunday: "星期日",
  Supplier: "供应商",
  "Supplier specification": "供应商规格书",
  Supply: "供应",
  Suspended: "已暂停",
  "Swift Current, Saskatchewan": "斯威夫特卡伦特，萨斯喀彻温省",
  "Switch Store": "切换门店",
  "Switch staff": "换人",
  "Switch staff with a PIN": "用 PIN 换人",
  "Switch staff · {storeLabel}": "换人 · {storeLabel}",
  "Switching…": "正在切换…",
  "System alerts could not be read. Check again in a moment; if this stays, ask BOP support to check the store system.":
    "无法读取系统提醒。请稍后再检查；如果一直如此，请联系 BOP 技术支持检查门店系统。",
  "System template role: its permissions follow the released template.":
    "系统模板角色：其权限跟随已发布的模板。",
  "System update in progress — ordering may pause for a few minutes.":
    "系统正在更新 — 点单可能暂停几分钟。",
  "TEST-ONLY": "仅供测试",
  Table: "桌台",
  "Table QR code": "桌台二维码",
  "Table QR code stops working in {value} day{value2}. Ask a manager to print a new one.":
    "桌台二维码将在 {value} 天后失效。请店长打印新的。",
  "Table QR codes": "桌台二维码",
  "Table QR codes unavailable": "桌台二维码暂不可用",
  "Table availability action": "桌台可用性操作",
  "Table close plan unavailable": "关台计划暂不可用",
  "Table closed": "已关台",
  "Table marked available.": "桌台已标记为可用。",
  "Table marked temporarily unavailable.": "桌台已标记为暂时不可用。",
  "Table not found": "未找到桌台",
  "Table open": "桌台使用中",
  "Table order": "桌台订单",
  "Table setup not finished": "桌台设置未完成",
  "Table state": "桌台状态",
  "Table {stableLabel}": "桌台 {stableLabel}",
  "Table {stableLabel} has a code. Print it now.": "桌台 {stableLabel} 已有码。请现在打印。",
  "Table {stableLabel} has a new code. The old code no longer works. Print the new one now.":
    "桌台 {stableLabel} 有了新码。旧码已失效。请现在打印新码。",
  "Table {stableLabel} is closed and free for the next party.":
    "桌台 {stableLabel} 已关闭，可接待下一桌。",
  "Table {tableLabel}": "桌台 {tableLabel}",
  "Table {tableLabel} order": "桌台 {tableLabel} 的订单",
  "Table {value} order paid": "桌台 {value} 的订单已付款",
  Tables: "桌台",
  "Tables closed once the guests have left": "顾客离开后已关台",
  "Tables still open from before": "之前仍开着的桌台",
  "Tables unavailable": "桌台暂不可用",
  "Tables unavailable. Check your connection and refresh.": "桌台暂不可用。请检查网络后刷新。",
  Tablet: "平板",
  "Tablet name": "平板名称",
  "Take actions from the queue. Your filters are kept when you return.":
    "请在队列中操作。返回时会保留你的筛选。",
  "Take an order for this table": "为这张桌台点单",
  "Take order for table {stableLabel}": "为桌台 {stableLabel} 点单",
  "Counter orders have no pickup code: call the number, check each item, then hand it over.":
    "柜台点单没有取餐码：叫号后逐样核对，再交给客人。",
  "Shelf: {shelf}": "取餐架：{shelf}",
  "1 package": "1 件",
  "{packageCount} packages": "{packageCount} 件",
  "{day} still needs closing: its checks could not be read.": "{day}还没结完：核对记录读取不到。",
  "{day} still needs closing: not yet checked against the payment provider.":
    "{day}还没结完：还没和支付平台对账。",
  "{day} still needs closing: its totals differ from the provider statement.":
    "{day}还没结完：总数和支付平台账单对不上。",
  "{day} still needs closing: 1 payment to look at.": "{day}还没结完：有 1 笔付款要看一下。",
  "{day} still needs closing: {count} payments to look at.":
    "{day}还没结完：有 {count} 笔付款要看一下。",
  "The last closed day could not be checked just now. Refresh to try again.":
    "上一个营业日暂时查不到，请刷新再试。",
  "Taken at the counter. {value}{value2}": "柜台下单。{value}{value2}",
  "Taken by staff": "员工录入",
  "Taken on card machine": "刷卡机实收",
  "Takes effect: {value}": "生效时间：{value}",
  "Takes this version out of review and opens a copy to edit; it must be submitted for review again.":
    "将此版本撤出审核并打开一个副本进行编辑；它必须重新提交审核。",
  "Talk to me before changing this": "更改前请先和我商量",
  "Task Inbox": "任务收件箱",
  "Task Inbox unavailable": "任务收件箱暂不可用",
  "Task actions unavailable": "任务操作不可用",
  "Task records": "任务记录",
  Tasks: "任务",
  Tax: "税",
  "Tax Configuration unavailable": "税务配置暂不可用",
  "Tax Draft request could not be confirmed": "税务草稿请求未能确认",
  "Tax and payment": "税务和付款",
  "Tax class": "税类",
  "Tax class {value}": "税类 {value}",
  "Tax class {value} — {choice}": "税类 {value} — {choice}",
  "Tax classes": "税类",
  "Tax classes your products use that are not listed above": "你的商品使用、但上面未列出的税类",
  "Tax classifications": "税类",
  "Tax classifications can't be reached right now. Try again in a moment.":
    "目前无法访问税类。请稍后重试。",
  "Tax classifications could not be loaded or changed": "无法加载或更改税类",
  "Tax classifications could not be loaded. Choose Refresh fee classification choices to try again; tips, and fees that are Not set or Off, can still be saved.":
    '无法加载税类。请选择"刷新费用税类选项"重试；小费以及"未设置"或"关"的费用仍可保存。',
  "Tax classifications · Brand": "税类 · 品牌",
  "Tax configuration": "税务配置",
  "Tax configuration ending soon": "税务配置即将结束",
  "Tax rates and tax names are set in Tax review.": '税率和税名在"税务核对"中设置。',
  "Tax review": "税务核对",
  "Tax review is unavailable": "税务核对暂不可用",
  "Tax review · Store": "税务核对 · 门店",
  "Tax settings": "税务设置",
  "Tax settings (see Tax review): {value}": '税务设置（见"税务核对"）：{value}',
  "Tax settings are not the ones in force for this Store, or their registration or review has expired. Use the live Store's settings above, and check Tax review.":
    '税务设置不是本店当前生效的设置，或其登记或审核已过期。请使用上方当前门店的设置，并查看"税务核对"。',
  "Tax settings are the ones in force for this Store.": "税务设置是本店当前生效的设置。",
  "Tax · {label}": "税 · {label}",
  "Taxed for pickup and dine-in": "自取和堂食均征税",
  Taxes: "税费",
  "Tell the author what to fix; they save a corrected change for review.":
    "告诉作者需要修正什么；他们会保存修正后的更改以待审核。",
  Temperature: "温度",
  Starts: "开始使用",
  "Template publication confirmed. Store selection and operational readiness remain separate.":
    "已确认模板发布。门店选择和运营就绪仍需另行处理。",
  "Temporarily unavailable": "暂时不可用",
  "Temporary closure": "临时停业",
  "Terminal conflict": "终端冲突",
  "Test configuration (internal testing only)": "测试配置（仅限内部测试）",
  "Thanks. Your team now sees your name.": "谢谢。你的团队现在能看到你的名字了。",
  "That PIN didn't match. Try again. After 5 wrong tries the PIN locks for 15 minutes.":
    "PIN 不正确。请重试。输错 5 次后 PIN 会锁定 15 分钟。",
  "That PIN is too easy to guess. Choose a different one.": "这个 PIN 太容易被猜到。请换一个。",
  "That classification is no longer in the list. Reload to see the current list.":
    "该税类已不在列表中。请重新加载以查看当前列表。",
  "That classification is retired. It can't be renamed, made the default or used again.":
    "该税类已停用。不能重命名、设为默认或再次使用。",
  "That code could not be checked. Refresh the list, then try again.":
    "无法核对这个取餐码。请刷新列表后重试。",
  "That code did not match. Check the six-digit code in your authenticator app and try again.":
    "验证码不符。请核对验证器应用中的六位验证码后重试。",
  "That code doesn't match this order. Check the order number, then ask the customer to read the code again.":
    "这个取餐码与这笔订单不符。请核对单号，然后请顾客再读一次。",
  "That code was already used. Wait for the next code and enter it.":
    "这个验证码已用过。请等下一个验证码再输入。",
  "That day could not be read. It may be in the future or before the Store's configuration took effect.":
    "无法读取那一天。它可能在未来，或在门店配置生效之前。",
  "That option is no longer offered on the product. Refresh and check.":
    "商品已不再提供该选项。请刷新后核对。",
  "That option is no longer on the product. Refresh and check.":
    "商品上已没有该选项。请刷新后核对。",
  "That request did not go through; nothing changed.": "该请求没有成功；没有任何更改。",
  "That request is not valid.": "该请求无效。",
  "That's not the email this invitation was sent to. Cancel this invitation and invite again with the new address.":
    "这不是此邀请发送到的邮箱。请取消此邀请，并用新地址重新邀请。",
  "The Brand (saved earlier)": "品牌（之前保存的）",
  "The Brand allergen list this menu uses is not approved. Approve it under Allergens, then submit again.":
    '此菜单使用的品牌过敏原清单尚未批准。请在"过敏原"中批准，然后重新提交。',
  "The Brand has no active items yet. Create products under Products.":
    '品牌还没有有效的商品。请在"商品"中创建商品。',
  "The Brand has no default classification now.": "品牌现在没有默认税类。",
  "The Owner is also alerted by {value}.": "店主也会通过{value}收到提醒。",
  "The SKU's previous recipe in the same scope stops applying at the same moment.":
    "SKU 在同一范围内之前的配方会同时停止适用。",
  "The Store administration API is not connected. No draft or business fact was changed.":
    "门店管理 API 未连接。没有更改任何草稿或业务数据。",
  "The Store issues receipts with a published template today. Keep it unless you want customers' receipts to change.":
    "门店目前使用已发布的模板开收据。除非你想改变顾客的收据，否则请保留它。",
  "The Store must keep at least one active Owner. Assign another Owner first.":
    "门店必须至少保留一位有效的店主。请先分配另一位店主。",
  "The Store's configuration changed after this setup was saved, so nothing was created. Recover the request, save the setup again, then create the configuration.":
    "保存此设置后门店的配置已变更，因此没有创建任何内容。请恢复请求，再次保存设置，然后创建配置。",
  "The Store's configuration changed after this setup was saved. Save the setup again, then create the configuration.":
    "保存此设置后门店的配置已变更。请再次保存设置，然后创建配置。",
  "The Store's details": "门店的信息",
  "The Store's opening stock has already been posted. Later stock arrives through receipts and counts.":
    "门店的期初库存已过账。之后的库存通过收货和盘点记录。",
  "The Store's opening stock is set. New stock arrives through receipts and counts.":
    "门店的期初库存已设定。新库存通过收货和盘点记录。",
  "The Store’s configuration changed after this setup was saved. Save the setup again (it then builds on the latest configuration) before creating a configuration.":
    "保存此设置后门店的配置已变更。创建配置前请再次保存设置（它会基于最新配置）。",
  "The action was not accepted. Refresh and review the current work item.":
    "操作未被接受。请刷新并查看当前工作项。",
  "The alert monitor is not running, so problems with the store system, backups and certificate are not being checked. Ask BOP support to start it.":
    "提醒监控未运行，因此门店系统、备份和证书的问题未被检查。请联系 BOP 技术支持启动它。",
  "The alert monitor stopped reporting{value}. Problems are not being checked. Ask BOP support to restart it.":
    "提醒监控已停止报告{value}。问题未被检查。请联系 BOP 技术支持重启它。",
  "The amount changed. Charge the new total before recording it.":
    "金额已变化。请先按新的合计收款，再记录。",
  "The amount to charge is now {totalMinor}. Charge the difference, then record it.":
    "现在应收 {totalMinor}。请补收差额，然后记录。",
  "The answer was lost. Retry the same cancellation; it will not be applied twice.":
    "回应丢失了。请重试同一取消；不会重复执行。",
  "The answer was lost. Retry the same close; it will not be recorded twice.":
    "回应丢失了。请重试同一关闭；不会重复记录。",
  "The answer was lost. Retry the same remake; it will not be sent twice.":
    "回应丢失了。请重试同一重做；不会重复发送。",
  "The approval or reference code on the card machine slip, to match the machine's day total. Never the card number.":
    "刷卡机签购单上的授权码或参考号，用于核对刷卡机的当日合计。绝不是卡号。",
  "The approval or reference code printed on the refund slip. Never the card number.":
    "退款签购单上打印的授权码或参考号，绝不是卡号。",
  "The authorized Task queue is not enabled for this Store.": "本门店未启用已授权的任务队列。",
  "The authorized query returned no visible Task records. No business outcome is inferred.":
    "已授权的查询没有返回可见的任务记录。不推断任何业务结果。",
  "The board now shows the remake's current state.": "看板现在显示重做的当前状态。",
  "The board was hidden while this device was away. Resume reloads the board and rechecks the current operator Session.":
    "设备离开期间看板已隐藏。继续会重新加载看板并重新核对当前操作员的登录状态。",
  "The business day must start at the same time as it does now, so past days and reports keep their boundaries. Change it back in the time zone and business day step.":
    "营业日开始时间必须与现在相同，这样过去的营业日和报表才能保持界限。请在“时区和营业日”这一步改回来。",
  "The business day starts at the same time as now.": "营业日开始时间与现在相同。",
  "The card provider couldn't confirm the guest's payment for this round. Ask the guest whether their card was charged for it.":
    "发卡方无法确认顾客为这一轮的付款。请问顾客卡上是否已为此扣款。",
  "The change could not be sent. Check your connection and try again.":
    "无法发送更改。请检查网络后重试。",
  "The change is not valid. Check the amounts.": "更改无效。请检查数量。",
  "This round was entered by staff, and nobody recorded its card-machine payment.":
    "这一轮是店员录入的，还没有人记录它的刷卡机收款。",
  "Cancelling means it never goes to the kitchen and its items go back to stock. If the card machine was charged for it, don't cancel: choose “Keep round”, then “Record card-machine payment”, so the kitchen makes it.":
    "取消后这一轮不会送去厨房，菜品退回库存。如果刷卡机已经为它收过款，请不要取消：点“保留这一轮”，再点“记录刷卡机付款”记下这笔收款，厨房才会制作。",
  "The change was refused because the input is invalid.": "输入无效，更改被拒绝。",
  "The change was refused. No role or permission outcome was inferred.":
    "更改被拒绝。未推断任何角色或权限结果。",
  "The charge details could not be read. Check your access and try again.":
    "无法读取扣款详情。请检查你的权限后重试。",
  "The check could not be confirmed. Try the same check again before asking for the code again.":
    "核对未能确认。在再次索要取餐码之前，请重试同一核对。",
  "The check made at submission has expired; submit again to approve it.":
    "提交时的核对已过期；请重新提交后再批准。",
  "The check made at submission holds until ": "提交时的核对有效至 ",
  "The code could not be checked. Check your connection and try again.":
    "无法核对验证码。请检查网络后重试。",
  "The code for table {stableLabel} is turned off. Guests who scan it are asked to see a staff member.":
    "桌台 {stableLabel} 的码已关闭。扫描它的顾客会被请去找员工。",
  "The code matches, but this device is not set up as the pickup counter, so the handover cannot be recorded here. Record it on the pickup counter device.":
    "取餐码匹配，但本设备未设置为取餐柜台，因此不能在这里记录交付。请在取餐柜台设备上记录。",
  "The code matches. Hand over the order below, then confirm.":
    "取餐码匹配。请交付下方订单，然后确认。",
  "One file can hold up to {count} table codes. Nothing changed. Print the tables one at a time from their rows.":
    "一个文件最多可放 {count} 张桌台二维码。没有任何更改。请在各桌台行中逐个打印。",
  "The codes could not be downloaded. Nothing changed; try again.":
    "无法下载桌台二维码。没有任何更改；请重试。",
  "The confirmed refund could not be read. Refresh once the refund is confirmed and your access is current.":
    "无法读取已确认的退款。请在退款确认且你的权限有效后刷新。",
  "The connection may have dropped while the page was opening. Check the Wi-Fi, then try again. Nothing you saved is affected.":
    "页面打开时网络可能断开了。请检查 Wi-Fi 后重试。你已保存的内容不受影响。",
  "The count changed since you opened it. Refresh and try again.":
    "你打开后盘点已变更。请刷新后重试。",
  "The count is not valid. A count needs at least one line before it is submitted.":
    "盘点无效。提交前至少需要一行。",
  "The current Store settings could not be loaded. Connect and refresh to try again.":
    "无法加载当前门店设置。请联网并刷新重试。",
  "The current configuration observation expired. Refresh before a new request.":
    "当前配置的读取已过期。发出新请求前请先刷新。",
  "The current settings check expired. Refresh to read the current Store again.":
    "当前设置的核对已过期。请刷新以重新读取当前门店。",
  "The customer": "顾客本人",
  "The customer did not leave a name or phone for this order.":
    "顾客没有为这笔订单留下名字或手机号。",
  "The customer is refunded in full, {refundMinor} including tip.":
    "顾客会获得全额退款 {refundMinor}，包括小费。",
  "The customer's contact was removed on {value} (contacts are kept only for a limited time).":
    "顾客的联系方式已于 {value} 删除（联系方式只保留有限时间）。",
  "The customer removed their contact on {value}, from their order page.":
    "顾客已于 {value} 在自己的订单页删除了联系方式。",
  "Staff removed the customer's contact on {value}, at the customer's request.":
    "员工已于 {value} 应顾客要求删除了联系方式。",
  "The customer's contact was removed on {value}, when the restaurant left BOP.":
    "顾客的联系方式已于 {value} 删除（这家餐厅已停止使用 BOP）。",
  "The customer's name and phone were deleted after the retention period.":
    "顾客的名字和手机号已在保留期满后删除。",
  "The customer's pickup code has expired.": "顾客的取餐码已过期。",
  "The customer's pickup code is still valid. Use this only when they can't show it. Choose why, then ask for the order number and check it with the name or the last four digits of the phone on the order. Your name and the reason are kept with the handover.":
    "顾客的取餐码仍然有效。只有在顾客无法出示时才使用此项。请选择原因，然后询问单号，并与订单上的名字或手机号后四位核对。你的名字和原因会随交付一起保存。",
  "The day could not be read. Check your connection and refresh.":
    "无法读取这一天。请检查网络后刷新。",
  "The declaration is not valid. Choose where it comes from, name the document and give a future valid-until date.":
    "申报无效。请选择来源、填写文件名称，并给出将来的有效期。",
  "The default location cannot be deactivated; the Store always needs one.":
    "默认库位不能停用；门店始终需要一个默认库位。",
  "The details could not be published. Check your connection and try again.":
    "无法发布这些信息。请检查网络后重试。",
  "The details could not be saved. Check your connection and try again.":
    "无法保存这些信息。请检查网络后重试。",
  "The details of this payment difference could not be loaded, so what to do next is not shown. Refresh the page to try again.":
    "无法加载这笔付款差异的详情，因此不显示下一步怎么做。请刷新页面重试。",
  "The dish comes off the board. Nothing was recorded as waste.":
    "这道菜已从看板移除。没有记录损耗。",
  "The dish counts as done again, as it was before.": "这道菜恢复为已完成，和之前一样。",
  "The dish goes back to in progress on this board. Nothing is recorded as waste.":
    "这道菜在此看板上恢复为制作中。不记录损耗。",
  "The dish is back in progress. Nothing was recorded as waste.":
    "这道菜已恢复为制作中。没有记录损耗。",
  "The dish is not finished, or it was already remade too many times. The board has been refreshed.":
    "这道菜尚未完成，或已重做太多次。看板已刷新。",
  "The first check found a difference. The day was checked again after new records arrived and now matches the provider statement, so that difference is resolved. Both checks stay in the history.":
    "首次核对发现差异。新记录到达后重新核对了这一天，现在与支付方对账单一致，因此该差异已解决。两次核对都保留在记录中。",
  "The first dish is recorded as waste. The guest is not charged again.":
    "第一份记为损耗。不会再次向顾客收费。",
  "The first dish was still thrown away, so it stays recorded as waste. The guest is not charged again.":
    "第一份仍被丢弃了，因此仍记为损耗。不会再次向顾客收费。",
  "The first dish's ingredients are recorded as waste. The guest is not charged again, and the order is not shown as served twice.":
    "第一份的配料记为损耗。不会再次向顾客收费，订单也不会显示上桌两次。",
  "The follow-up could not be read. Restore your connection and access, then review again.":
    "无法读取跟进。请恢复网络和权限后重新查看。",
  "The food was made, so its ingredients are recorded as used.": "菜已做好，因此配料记为已使用。",
  "The guest paid more than the order now costs. Refund the difference on the Orders page.":
    "顾客付款多于订单现价。请在订单页退还差额。",
  "The guest's card payment is still being confirmed. Try again in a minute; nothing was cancelled.":
    "顾客的刷卡付款仍在确认中。请一分钟后重试；没有取消任何内容。",
  "The guests at table {stableLabel} have left": "桌台 {stableLabel} 的顾客已离开",
  "The guests at table {tableLabel} have left": "桌台 {tableLabel} 的顾客已离开",
  "The handoff was not confirmed. Refresh before trying again.": "交付未确认。重试前请先刷新。",
  "The handover could not be confirmed. Do not hand anything over again; try confirming the same handover again.":
    "交付未能确认。不要再次交付任何东西；请再次尝试确认同一交付。",
  "The highlighted count is not valid for the item's unit precision.":
    "高亮的清点数不符合该品项的单位精度。",
  "The highlighted ingredient has no current allergen declaration in this version. Declare it under Allergens, then save the recipe again (its reviews start over).":
    '高亮的配料在此版本中没有有效的过敏原申报。请在"过敏原"中申报，然后再次保存配方（审核会重新开始）。',
  "The highlighted line asks for more than is in stock there. If the stock figure is wrong, count the item first.":
    "高亮行要求的数量多于该处的库存。如果库存数不对，请先清点该品项。",
  "The highlighted line is not valid: check item, location, lot, quantity precision and reason (a note is needed for Other).":
    '高亮行无效：请检查品项、库位、批号、数量精度和原因（选"其他"需填写备注）。',
  "The highlighted line is not valid: check item, location, quantities, lot/expiry, reason and cost.":
    "高亮行无效：请检查品项、库位、数量、批号/效期、原因和成本。",
  "The highlighted line is not valid: check the item or sub-recipe (active, stock-tracked), quantity, loss, cost and kitchen station.":
    "高亮行无效：请检查品项或子配方（已启用、跟踪库存）、数量、损耗、成本和厨房工位。",
  "The highlighted line is not valid: check the item, location, quantity precision, lot and expiry.":
    "高亮行无效：请检查品项、库位、数量精度、批号和效期。",
  "The host manages the shared cart. A transfer changes future permissions and preserves previous actions.":
    "主持人管理共享购物车。转让会改变之后的权限，之前的操作保持不变。",
  "The ingredient or the allergen list changed since you opened it. Refresh and declare again.":
    "你打开后，配料或过敏原清单已变更。请刷新后重新申报。",
  "The ingredient {ingredientName}": "配料{ingredientName}",
  "The ingredients are measured differently (for example weight and volume), so the same amount cannot be used.":
    "这些配料的计量方式不同（例如重量和体积），不能使用相同数量。",
  "The ingredients in stock are on hold or past their use-by date.": "库存中的配料被冻结或已过期。",
  "The invitation was saved but we couldn't confirm the email went out. Try Resend again in a few minutes.":
    '邀请已保存，但无法确认邮件已发出。请几分钟后再次点击"重新发送"。',
  "The invitation was saved but we couldn't confirm the email went out. Use Resend on their page.":
    '邀请已保存，但无法确认邮件已发出。请在其页面使用"重新发送"。',
  "The item changed or the action is not allowed in its current status. Refresh and try again.":
    "品项已变更，或其当前状态不允许此操作。请刷新后重试。",
  "The item changed since you opened the page, or is not offered here. Refresh and check.":
    "你打开页面后商品已变更，或本店不提供。请刷新后核对。",
  "The kitchen finished orders with more than the last count found, so the count missed some stock or a delivery was not recorded. Count these items again to correct the stock.":
    "厨房完成的订单用量多于上次盘点数，说明盘点漏了部分库存，或有收货未记录。请重新清点这些品项以修正库存。",
  "The kitchen has started one of these items. Close to refresh; use a refund for items already started.":
    "厨房已开始制作其中一项。关闭以刷新；已开始制作的商品请改用退款。",
  "{choice} is not on any dish yet. Open a dish that uses {group} and tick it.":
    "{choice}还没有加到任何菜品上。请打开使用「{group}」的菜品，勾选它。",
  "{choice} is not on any dish yet. Open a dish that uses its group and tick it.":
    "{choice}还没有加到任何菜品上。请打开使用这个规格组的菜品，勾选它。",
  Required: "必选",
  Optional: "可选",
  "Optional · up to {max}": "可选 · 最多 {max} 项",
  "Required · choose {max}": "必选 · 选 {max} 项",
  "Choose {min} to {max}": "请选择 {min} 到 {max} 项",
  "{name} allows at most {max}. Choose fewer.": "{name}最多可选 {max} 份，请减少。",
  "Nothing to prepare: hand it over or refund it.": "这单无需厨房制作：请直接交给顾客，或退款。",
  "The kitchen has marked it started — use a refund instead.": "厨房已标记开始 — 请改用退款。",
  "The kitchen hasn't finished recording this order yet. Check again in a minute.":
    "厨房尚未完成这笔订单的记录。请一分钟后再查看。",
  "The kitchen is still remaking {value} for this order. Closing it also cancels the remake and takes it off the Kitchen screen. Tell the kitchen to stop making it.":
    "厨房仍在为这笔订单重做{value}。关闭它也会取消重做并从厨房屏移除。请告诉厨房停止制作。",
  "The kitchen queue could not be loaded. Refresh to try again.": "无法加载厨房队列。请刷新重试。",
  "The kitchen steps of the published version are reviewed once more (cost and food safety) before kitchen tickets can show them.":
    "已发布版本的厨房步骤需再经过一次审核（成本和食品安全），厨房票据才会显示它们。",
  "The kitchen system was busy for a moment and nothing was changed. Try again.":
    "厨房系统刚才繁忙，没有任何更改。请重试。",
  "The last authorized page remains visible for reference. Task actions are disabled.":
    "上一次已授权的页面仍保留供参考。任务操作已停用。",
  "The location changed, the code is already used, or the Store is already set up. Refresh and try again.":
    "库位已变更、代码已被使用，或门店已设置。请刷新后重试。",
  "The menu changed since you opened it. Refresh and check again.":
    "你打开后菜单已变更。请刷新后再核对。",
  "The menu could not be loaded": "无法加载菜单",
  "The menu is not valid. Each section needs a distinct name, and an item may appear once per section.":
    "菜单无效。每个分区需要不同的名称，同一商品在每个分区只能出现一次。",
  "The most a customer can choose must not be less than the least.":
    "顾客最多可选数量不能少于最少数量。",
  "The name and phone on the order can't be shown right now.": "暂时无法显示订单上的名字和手机号。",
  "The new code works as soon as it is printed and placed on the table.":
    "新码打印并放到桌上后即可使用。",
  "The new ingredient has no current allergen declaration. Declare it under Allergens first.":
    '新配料没有有效的过敏原申报。请先在"过敏原"中申报。',
  "The new ingredient is not an active stock item.": "新配料不是有效的库存品项。",
  "The next named operator must sign in before using this board.":
    "下一位具名操作员需先登录才能使用此看板。",
  "The number on the ticket or receipt, or the table. Shows only that order's work.":
    "票据或收据上的单号，或桌台号。只显示该订单的工作。",
  "The option set changed since you opened it. Refresh and check again.":
    "你打开后选项组已变更。请刷新后再核对。",
  "The option set is not valid. It needs a name, at least one option, different option names, and limits that customers can meet with the options offered.":
    "选项组无效。需要名称、至少一个选项、不重复的选项名称，以及顾客用现有选项能满足的数量限制。",
  "The order changed meanwhile. Refresh it and try again.": "订单在此期间已变更。请刷新后重试。",
  "The order could no longer be fulfilled after payment.": "付款后该订单已无法完成。",
  "The order could not be sent. Check the order and try again. If it keeps failing, check Home for an alert and take the order on paper.":
    "订单无法发送。请检查订单后重试。如果一直失败，请查看首页的提醒，并用纸质记录订单。",
  "The order leaves the queue and its items return to stock.": "订单会离开队列，商品退回库存。",
  "The order wasn't closed.": "订单未关闭。",
  "The order will not be made. The customer is refunded in full to their original payment method and sees that the store could not accept it.":
    "这笔订单不会制作。顾客的付款会全额退回原付款方式，顾客会看到门店未能接单。",
  "The order's payments aren't settled yet. Check the order on the Orders page.":
    "订单付款尚未结清。请在订单页查看该订单。",
  "The original save was committed. Current saved settings are shown.":
    "原来的保存已提交。显示的是当前已保存的设置。",
  "The original save was not committed. You can continue editing.":
    "原来的保存未提交。你可以继续编辑。",
  "The original save was not committed. You can continue with a new save.":
    "原来的保存未提交。你可以继续进行新的保存。",
  "The other {value} ready items stay as they are; serve them next.":
    "其余 {value} 项可上桌的保持不变；请接着上桌。",
  "The payment could not be recorded. Try again.": "付款未能记录。请重试。",
  "The payment or refund selection changed. Refresh before trying again.":
    "付款或退款的选择已变更。重试前请先刷新。",
  "The payment provider took this charge, but it matches no order or payment in this store. Review it below and refund it if no order was paid by it.":
    "支付方收取了这笔款项，但它与本店任何订单或付款都不对应。请在下方核查，如果没有订单用它付款，请退款。",
  "The payment save could not be confirmed. Recover the original save before making another change.":
    "无法确认付款保存。再做其他更改前，请先恢复原来的保存。",
  "The payment was made more than 24 hours ago": "付款已超过 24 小时",
  "The payment was made on an earlier business day": "付款发生在较早营业日",
  "The payment was refunded automatically; this order cannot be accepted.":
    "付款已自动退回；这笔订单不能接单。",
  "The payment, including any tip, is being refunded in full.": "付款（包括小费）正在全额退回。",
  "What is left of the payment, including any tip left, is being refunded.":
    "正在退回付款剩余的全部金额，包括剩余小费。",
  "The payment, including any tip, was refunded in full.": "付款（包括小费）已全额退回。",
  "The person who made it": "提出更改的人",
  "The person who recorded the waste cannot review it.": "记录报损的人不能审核它。",
  "The person who requested this refund cannot approve it. Ask another manager.":
    "提出此退款申请的人不能批准它。请找另一位店长。",
  "The person who saved this change cannot review it.": "保存此更改的人不能审核它。",
  "The person who submitted the count cannot review or approve it.":
    "提交盘点的人不能审核或批准它。",
  "The photo didn't upload. Check the connection and try again.":
    "照片没有上传成功。请检查网络后重试。",
  "The photo was not recorded": "照片未记录",
  "The pickup queue could not be loaded. Refresh to try again.": "无法加载取餐队列。请刷新重试。",
  "The previous cook’s shift must be handed over first. Use Hand over / sign out, then start the kitchen display again.":
    '需先完成上一位厨师的交接。请使用"交接 / 退出"，然后重新启动厨房屏。',
  "The price book changed since you opened it. Refresh and check again.":
    "你打开后价目表已变更。请刷新后再核对。",
  "The prices are not valid. Enter amounts like 4.50 (up to 99,999.99).":
    "价格无效。请输入例如 4.50 的金额（最多 99,999.99）。",
  "The product changed since you opened it. Refresh and check again.":
    "你打开后商品已变更。请刷新后再检查。",
  "The product is not valid. A name, a code (capital letters, digits, hyphen), a tax class and at least one size with its own code and name are required; size names must differ.":
    "商品无效。需要名称、代码（大写字母、数字、连字符）、税类，以及至少一个有自己代码和名称的规格；规格名称不能重复。",
  "The projection is stale. Refresh before acting.": "投影已过时。操作前请先刷新。",
  "The published recipe stays in use until this revision is reviewed, published and assigned to its SKUs.":
    "已发布的配方会继续使用，直到此修订版经过审核、发布并分配给其 SKU。",
  "The queue has been refreshed. Review the current item before choosing an action.":
    "队列已刷新。选择操作前请先查看当前项。",
  "The receipt changed or was already recorded. Refresh and check before trying again.":
    "收货单已变更或已记录。重试前请先刷新并核对。",
  "The receipt is not valid. A supplier name and at least one line are required.":
    "收货单无效。需要供应商名称和至少一行。",
  "The receipt template the Store started with could not be checked now. Refresh saved templates to try again.":
    "目前无法检查门店开业时的收据模板。请刷新已保存的模板重试。",
  "The recipe changed or this step was already recorded. Refresh and check again.":
    "配方已变更，或这一步已记录。请刷新后再检查。",
  "The recipe is not valid. A name, a code (capital letters, digits, hyphen), a yield, at least one ingredient and one kitchen step are required.":
    "配方无效。需要名称、代码（大写字母、数字、连字符）、产出、至少一种配料和一个厨房步骤。",
  "The recipe is used by a SKU or by another recipe. Move those to another recipe first (Store-specific assignments can be removed in their Store).":
    "此配方正被某个 SKU 或其他配方使用。请先将它们改用其他配方（门店专用的分配可在对应门店移除）。",
  "The refund could not be checked.": "无法查看退款。",
  "The refund did not go through. Check this order's payment in Payments.":
    '退款没有成功。请在"付款"中查看这笔订单的付款。',
  "The refund hasn't gone through yet. If the payment provider or the internet is down, press Check refund again once it is back: the refund is sent then, never twice.":
    '退款尚未完成。如果支付方或网络中断，请在恢复后再次点击"查看退款"：届时退款会发出，绝不会重复。',
  "The refund status could not be checked. Try again.": "无法查看退款状态。请重试。",
  "The remake changed on another screen. The board has been refreshed.":
    "重做在另一块屏幕上已变更。看板已刷新。",
  "The reports could not be read just now. Refresh in a minute; if it keeps happening, contact BOP support.":
    "现在没能读取报表。请过一分钟再刷新；如果一直这样，请联系 BOP 支持。",
  // WP-2423 M160: a Store's first business day and the days before it.
  "No sales in this period": "这段时间没有销售",
  "The store started using this system on {date}, so there are no sales before then.":
    "门店从 {date} 开始使用本系统，之前没有销售记录。",
  "Show from {date}": "从 {date} 开始显示",
  "Records begin on {date}. Days before that have no sales and are counted as zero.":
    "记录从 {date} 开始。之前的日子没有销售，按 0 计。",
  "First day · from {time}": "第一天 · {time} 起",
  "The request already completed. Its code cannot be displayed again. Confirm replacement to generate a new code.":
    "请求已完成，入桌码不能再次显示。确认更换以生成新码。",
  "The request could not be confirmed. Recover its original save or submission before writing again.":
    "无法确认请求。再次写入前，请先恢复原来的保存或提交。",
  "The request is not valid.": "请求无效。",
  "The requested Task Inbox route was not found.": "未找到请求的任务收件箱路由。",
  "The requested role is unavailable in this scope.": "此范围内没有所请求的角色。",
  "The response was lost. Retry this same operation to recover its result; do not create another operation.":
    "回应丢失了。请重试同一操作以取得结果；不要另行创建操作。",
  "The rest could not be offered. Refresh and try again, or offer them under Item availability.":
    '其余的未能提供。请刷新后重试，或在"商品供应"中提供。',
  "The result could not be confirmed. Retry this same request to check its outcome.":
    "无法确认结果。请重试同一请求以查看其结果。",
  "The result is unknown. Recover the original request before sending another command.":
    "结果未知。发送其他命令前，请先恢复原来的请求。",
  "The result is unknown. Retry the same host transfer before choosing another table or operation.":
    "结果未知。在选择其他桌台或操作前，请重试同一主持人转让。",
  "The result is unknown. Retry the same request before starting another operation.":
    "结果未知。开始其他操作前，请重试同一请求。",
  "The result is unknown. Retry the same request to recover its result.":
    "结果未知。请重试同一请求以取得结果。",
  "The result is unknown. Retry the same table request before starting another operation.":
    "结果未知。开始其他操作前，请重试同一桌台请求。",
  "The result is unknown. Retry this same request to recover its result; do not create another serving operation.":
    "结果未知。请重试同一请求以取得结果；不要另行创建上桌操作。",
  "The review could not be prepared. Every item needs a published recipe whose ingredients all have current allergen declarations (see Allergens and Recipes), and the Brand allergen list must be approved.":
    '无法准备审核。每件商品都需要一个已发布的配方，且其所有配料都有有效的过敏原申报（见"过敏原"和"配方"），品牌过敏原清单也需已批准。',
  "The role or policy changed, or the role is still assigned. Refresh and try again.":
    "角色或策略已变更，或角色仍被分配。请刷新后重试。",
  "The save could not be confirmed. Recover the original save before making another change.":
    "无法确认保存。再做其他更改前，请先恢复原来的保存。",
  "The save could not be confirmed. Recover the original save before saving again.":
    "保存未能确认。再次保存前请先恢复原来的保存。",
  "The save result could not be confirmed. Recover the original save before making another change.":
    "无法确认保存结果。再做其他更改前，请先恢复原来的保存。",
  "The saved draft has not been submitted for review.": "已保存的草稿尚未提交审核。",
  "The saved style was changed elsewhere. What is saved now is shown; save again if you still need to.":
    "已保存的样式在别处被改过。现在显示的是已保存的内容；如仍需要，请再保存一次。",
  "This style could not be saved as it is.": "这个样式无法按现在的内容保存。",
  "The saved settings or their baseline changed. Refresh, then discard your local edits to use the latest saved version.":
    "已保存的设置或其基准已变更。请刷新，然后放弃本地编辑以使用最新保存的版本。",
  "The saved setup still has settings that are not set (see the list in this step). Finish them, save the setup, then create the configuration.":
    "已保存的设置中仍有未设置的项（见此步骤中的列表）。请完成它们，保存设置，然后创建配置。",
  "The saved setup still has settings that are not set, so nothing was created. Recover the request, finish those settings in the earlier steps and save, then create the configuration.":
    "已保存的设置中仍有未设置的项，因此没有创建任何内容。请恢复请求，在前面的步骤中完成这些设置并保存，然后创建配置。",
  "The saved source or configuration changed. Refresh before a new request; recover any pending original first.":
    "已保存的来源或配置已变更。发出新请求前请先刷新；如有待处理的原请求，请先恢复。",
  "The selected Store or Actor changed. Return to the original scope to recover its request.":
    "所选门店或操作人已变更。请回到原来的范围以恢复其请求。",
  "The selected Store or signed-in session changed. Open setup for the current Store.":
    "所选门店或登录已变更。请为当前门店打开设置。",
  "The setting changed since it was shown. It has been refreshed — check it and try again.":
    "显示后设置已变更。已刷新 — 请核对后重试。",
  "The settlement run compares the day's totals with the provider's statement after the business day closes.":
    "营业日结束后，结算运行会把当天合计与支付方对账单进行比较。",
  "The sign-in page could not be reached.": "无法打开登录页面。",
  "The staff list couldn't be loaded. Try again. If it keeps happening, sign in with your account.":
    "无法加载员工列表。请重试。如果一直如此，请用你的账号登录。",
  "The staff list has changed. Choose your name again.": "员工列表已变更。请重新选择你的名字。",
  "The staff member who asked": "提出申请的员工",
  "The staff or role state changed. Refresh and try again.": "员工或角色状态已变更。请刷新后重试。",
  "The store is closed, so no new table orders can be taken now. A paper order taken earlier can still be entered under Paper order.":
    '门店已打烊，现在不能接新的桌台订单。之前记录的纸质订单仍可在"纸质订单"中录入。',
  "The store name and contact details could not be loaded": "无法加载门店名称和联系方式",
  "The store's records are busy with orders and payments. Trying again in a few seconds…":
    "门店记录正忙于处理订单和付款。几秒后重试…",
  "The store's records are still busy with orders and payments. Refresh in a minute.":
    "门店记录仍在忙于处理订单和付款。请一分钟后刷新。",
  "The store's records show {ours} in {value}; the payment provider's statement shows {value2} ({ours2}).":
    "门店记录显示 {value} 为 {ours}；支付方对账单显示 {value2}（{ours2}）。",
  "The store's totals for {value} do not match the payment provider's statement. Settlement explains the difference and what to do.":
    "门店 {value} 的合计与支付方的对账单不一致。结算页会说明差异及处理方法。",
  "The submission was cancelled after payment.": "付款后提交已被取消。",
  "The system couldn't place this order (a problem on our side, not with the order). Nothing was charged. Send it once more. If it fails again, take the order on paper, charge it on the card machine and enter it under Paper order later. Home shows any alert.":
    '系统无法下这笔订单（是我们这边的问题，不是订单的问题）。没有收费。请再发送一次。如果仍然失败，请用纸质记录订单，在刷卡机上收款，之后在"纸质订单"中录入。首页会显示提醒。',
  "The system couldn't send this round for {table} (a problem on our side, not with the order). Nothing was sent to the kitchen or charged. Send it once more. If it fails again, take the order on paper, charge it on the card machine and enter it under Paper order later. Home shows any alert.":
    '系统无法为{table}发送这一轮（是我们这边的问题，不是订单的问题）。没有发送到厨房，也没有收费。请再发送一次。如果仍然失败，请用纸质记录订单，在刷卡机上收款，之后在"纸质订单"中录入。首页会显示提醒。',
  "The table wasn't closed yet:": "桌台尚未关闭：",
  "This table's visit has already ended, or it isn't at this store. The tables have been read again.":
    "这桌的用餐已经结束，或不在本店。已重新读取桌台。",
  "This table's visit has already ended, or it isn't at this store. Refresh to see the tables as they are now.":
    "这桌的用餐已经结束，或不在本店。请刷新，查看桌台现在的情况。",
  "The table wasn't closed: its order changed while it was being closed. It has been checked again; review it and try again.":
    "桌台未关闭：关台过程中这桌的订单有了变化。已重新检查，请核对后重试。",
  "This table was just closed or changed on another device, so it wasn't closed here. It has been read again: check it before trying again.":
    "这桌刚在另一台设备上关台或有改动，这里没有关台。已重新读取，请核对后再试。",
  "The tax this Store charges on each product for pickup and dine-in. Rates change only through the tax configuration, with registration and professional review evidence. Source as of":
    "本店对每件商品在自取和堂食时收取的税。税率只能通过附带登记和专业审核证明的税务配置更改。数据截至",
  "The template changed or the original save conflicts. Refresh or recover the original save; no version has been silently substituted.":
    "模板已变更，或原来的保存有冲突。请刷新或恢复原来的保存；没有任何版本被悄悄替换。",
  "The receipt draft could not be loaded. It is read again by itself once the connection is back; an earlier save remains protected.":
    "无法加载收据草稿。网络恢复后会自动重新读取；之前的保存仍受保护。",
  "Could not connect just now. Try again once connected; an earlier save remains protected.":
    "暂时无法连接。联网后请再试一次；之前的保存仍受保护。",
  "The ticket changed on another screen. The board has been refreshed — check it again.":
    "票据在另一块屏幕上已变更。看板已刷新 — 请再核对一次。",
  "The time to pay this order ended at {at}. It is released and its items go back to stock. If you charged the card machine, refund it on the machine.":
    "这笔订单的付款时间已于 {at} 结束。订单已释放，商品退回库存。如果已在刷卡机上收款，请在刷卡机上退款。",
  "The time to pay this order has ended and it was released. Refund the card machine payment and take the order again.":
    "这笔订单的付款时间已结束，订单已释放。请在刷卡机上退款，然后重新点单。",
  "The time to pay this round ended at {at}. It was not sent to the kitchen and is cancelled automatically; nothing was charged in the system. If you charged the card machine, refund it on the machine.":
    "这一轮的付款时间已于 {at} 结束。它没有发送到厨房，会被自动取消；系统中未收取任何费用。如果已在刷卡机上收款，请在刷卡机上退款。",
  "The time zone is the Store's own time zone.": "时区是门店自己的时区。",
  "The time zone must be the Store's own time zone. Change it in the time zone and business day step.":
    "时区必须是门店自己的时区。请在“时区和营业日”这一步更改。",
  "The tip or service charge was changed by hand": "小费或服务费被手动修改",
  "The two PINs don't match.": "两次输入的 PIN 不一致。",
  "The waste record is not valid.": "报损记录无效。",
  "The web address of your own privacy notice (how you use and delete customer contact details).":
    "你自己的隐私声明的网址（说明你如何使用和删除顾客联系方式）。",
  "The work item changed. Refresh and review its current state before choosing an action.":
    "工作项已变更。选择操作前请刷新并查看其当前状态。",
  "The workspace is unavailable. No business action was attempted.":
    "工作台暂不可用。未执行任何业务操作。",
  "There are no open exceptions for this Store.": "本门店没有未解决的异常。",
  "There isn't enough left to make {name} with the rest of this order (other items use the same ingredients). Remove {name2} or change the other items, then send again. Nothing was sent or charged.":
    "结合此订单的其他商品，剩余数量不足以制作{name}（其他商品使用相同配料）。请移除{name2}或更改其他商品，再重新发送。未发送任何内容，也未收费。",
  "These are not changed in Store setup. They come from the Store as it runs today; save the setup draft after using them.":
    "这些不在门店设置中更改。它们来自门店目前的运行状态；使用后请存为草稿。",
  "These are the last items of this round: the whole round is cancelled and its remaining payment of {refund} is refunded{tip}.":
    "这是这一轮的最后几项：整轮会被取消，剩余付款 {refund} 会被退回{tip}。",
  "These are the last items: the whole order is cancelled and the remaining payment of {refund} is refunded{tip}.":
    "这是最后几项：整笔订单会被取消，剩余付款 {refund} 会被退回{tip}。",
  "These details could not be loaded. Refresh when connected; an earlier save remains protected.":
    "无法加载这些信息。联网后请刷新；之前的保存仍受保护。",
  "These hours are also the hours in Store setup. Saving them changes nothing else there.":
    "这些营业时间也是门店设置中的营业时间。保存它们不会更改那里的其他内容。",
  "These items are on this Store's menu but have no price in this book; it cannot be used here until they do:":
    "这些商品在本店菜单上，但在此价目表中没有价格；在定价之前不能在本店使用：",
  "These items can no longer be cancelled. Close to refresh the order.":
    "这些商品已无法取消。关闭以刷新订单。",
  "These items have no price in the price book this Store uses; customers cannot be quoted for them: {value}.":
    "这些商品在本店使用的价目表中没有价格；无法为顾客报价：{value}。",
  "These orders are from an earlier business day. Their numbers may repeat today's. If the customer collected the order, hand it over with the code or in person; if not, a manager closes it as not collected.":
    "这些订单来自较早营业日，单号可能与今天的重复。如果顾客来取，请用取餐码或当面核对后交付；如果没有，由店长作为未取餐关闭。",
  "These orders were taken before stock ran short (a count found less, or waste was recorded) and keep their ingredients. New orders can't use these items until it is fixed. For each order: get more and record the delivery under":
    "这些订单是在库存不足之前下的（盘点发现数量更少，或记录了报损），会保留其配料。在修正之前，新订单不能使用这些品项。对于每笔订单：补货并在以下位置记录收货：",
  "These products use a tax class that comes from this Store’s tax configuration and has no name in the Brand’s list above. Tax review shows its rates. To give products a named class, add it above, then choose it on each product once the tax configuration sets its rates.":
    '这些商品使用的税类来自本门店的税务配置，在上面的品牌列表中没有名称。"税务核对"会显示其税率。要为商品指定有名称的税类，请在上面添加，然后在税务配置设定其税率后，在每件商品上选择它。',
  "These rates are test values for internal testing only, not verified tax facts. Before real sales, the Store's registration and a professional review must confirm the rates (for example Ontario HST and any point-of-sale rebate on prepared food).":
    "这些税率仅为内部测试用的测试值，并非经核实的税务事实。正式销售前，必须由门店的税务登记和专业审核确认税率（例如安大略省 HST 以及预制食品的任何销售点退税）。",
  "These settings come from saved Store setup draft {sourceRevision}. Change them in Store setup.":
    "这些设置来自已保存的门店设置草稿 {sourceRevision}。请在门店设置中更改。",
  "These settings do not change the live Store.": "这些设置不会更改当前门店。",
  "These settings still need validation. This draft is not approved, published, or live.":
    "这些设置仍需校验。此草稿尚未批准、发布或生效。",
  "Order numbers restart every day, so these are not today's orders. {value}":
    "单号每天重新开始，这些不是今天的单。{value}",
  "These totals differ from the day-end settlement ({reportCollectedMinor} vs {settlementCollectedMinor} collected, {reportRefundedMinor} vs {settlementRefundedMinor} refunded). Refresh; if it stays, use the":
    "这些合计与日结不一致（已收 {reportCollectedMinor} 对 {settlementCollectedMinor}，已退 {reportRefundedMinor} 对 {settlementRefundedMinor}）。请刷新；如果仍不一致，请使用",
  "They get an email with a temporary password and sign in with their work email, a password they choose and an authenticator app.":
    "对方会收到一封含临时密码的邮件，并用工作邮箱、自己设置的密码和验证器应用登录。",
  "They sign in with their account and set a new one. This also unlocks a locked PIN and signs them out of PIN sign-ins.":
    "对方需用账号登录并设置新的 PIN。这也会解锁被锁定的 PIN，并让其退出 PIN 登录。",
  "This Store": "本门店",
  "This Store already uses this price book.": "本店已在使用此价目表。",
  "This Store charges": "本店收取",
  "This Store has no current tax configuration for sellable items.":
    "本门店没有针对可售商品的当前税务配置。",
  "This Store has no current tax configuration, so no order can be priced. A tax configuration with registration and professional review evidence is required.":
    "本门店没有当前的税务配置，因此无法为任何订单定价。需要一份附带登记和专业审核证明的税务配置。",
  "This Store has no kitchen station configured; kitchen steps need a station.":
    "本门店没有配置厨房工位；厨房步骤需要工位。",
  "This Store has no stock locations yet. Ask a manager to set them up.":
    "本门店还没有库位。请店长设置。",
  "This Store has no tables yet.": "本门店还没有桌台。",
  "This Store is unavailable in the current scope.": "当前范围内此门店不可用。",
  "This Store now charges these prices.": "本店现在按这些价格收费。",
  "This Store's current tax configuration does not cover the chosen tax class. Choose one it covers.":
    "本门店当前的税务配置不包括所选税类。请选择它包括的税类。",
  "This Store's go-live check is approved.": "本门店的上线检查已批准。",
  "This Store's go-live check is not approved, so its configuration cannot be published.":
    "本门店的上线检查未批准，因此其配置不能发布。",
  "This browser cannot keep the screen on — set the device to never sleep":
    "此浏览器无法保持屏幕常亮 — 请将设备设为永不休眠",
  "This can no longer be accepted as it is (its time ran out or an item ran out). Refresh orders to see what to do.":
    "它已无法按原样接单（时间已过或有商品售罄）。请刷新订单查看如何处理。",
  "Your role can't cancel a paid order; only a manager or the owner can. Ask one of them, or sign in as a staff member who can.":
    "你的角色不能取消已付款的订单，只有店长或店主可以。请找他们，或换有权限的员工登录。",
  "Your role can't cancel paid items; only a manager or the owner can. Ask one of them, or sign in as a staff member who can.":
    "你的角色不能取消已付款的菜品，只有店长或店主可以。请找他们，或换有权限的员工登录。",
  "This change was approved by you alone while Sole operator was off, so it cannot be published. Withdraw it, then send a new change for approval.":
    '此更改是在"独立经营者"关闭时由你单独批准的，因此不能发布。请撤回，然后重新提交更改审批。',
  "This change was withdrawn or declined. Make a new change instead.":
    "此更改已被撤回或拒绝。请做一项新的更改。",
  "This changed since you opened the page, or was already decided. Refresh and check.":
    "你打开页面后此内容已变更，或已有决定。请刷新后核对。",
  "This check is out of date. Check the published template again.":
    "这次核对已过期。请重新检查已发布的模板。",
  "This configuration changed. Refresh and review before saving.":
    "此配置已变更。保存前请刷新并核对。",
  "This configuration request is invalid.": "此配置请求无效。",
  "This configuration was approved by you alone while Sole operator was off, so it cannot be published. Recover the request, withdraw it, then send a new change for approval.":
    '此配置是在"独立经营者"关闭时由你单独批准的，因此不能发布。请恢复请求并撤回，然后重新提交更改审批。',
  "This configuration was approved by you alone while Sole operator was off, so it cannot be published. Withdraw it, then send a new change for approval.":
    '此配置是在"独立经营者"关闭时由你单独批准的，因此不能发布。请撤回，然后重新提交更改审批。',
  "This configuration was made before fees were part of Store setup, so it has no fee settings.":
    "此配置是在费用纳入门店设置之前创建的，因此没有费用设置。",
  "This configuration was withdrawn or declined, so this step was not recorded. Recover the request, then create a new configuration from the saved setup.":
    "此配置已被撤回或拒绝，因此这一步没有记录。请恢复请求，然后根据已保存的设置创建新配置。",
  "This configuration was withdrawn or declined. Create a new one from the saved setup.":
    "此配置已被撤回或拒绝。请根据已保存的设置创建新的配置。",
  "This configuration would take effect later or end on a date. Use the live Store's settings above so it takes effect when published, then save and create it again.":
    "此配置会在以后生效或在某日结束。请使用上方当前门店的设置，使其在发布时生效，然后保存并重新创建。",
  "This could not be done right now and nothing was changed. Try again in a moment; if it keeps failing, keep your count sheet and tell the manager.":
    "目前无法完成，未做任何更改。请稍后重试；如果一直失败，请保留你的盘点表并告诉店长。",
  "This count does not exist for the selected Store.": "所选门店没有这次盘点。",
  "This dashboard is a versioned, permission-trimmed projection. Drill-down opens owning fact pages; it never edits transaction truth.":
    "此看板是带版本、按权限裁剪的投影。下钻会打开数据所属的页面；绝不修改交易数据。",
  "This day": "这一天",
  "This day was checked more than once when it closed. The day's result is its scheduled check{value}; the other check stays in the history.":
    "这一天在关闭时被核对了不止一次。当天结果以计划核对为准{value}；另一次核对保留在记录中。",
  "This day was checked more than once when it closed. The day's result is its scheduled check{value}; the other checks stay in the history.":
    "这一天在关闭时被核对了不止一次。当天结果以计划核对为准{value}；其他核对保留在记录中。",
  "This device can't reach the store system. Check the connection, then try again.":
    "此设备无法连接门店系统。请检查网络后重试。",
  "This device is still offline. Try again once the Wi-Fi is back.":
    "此设备仍处于离线状态。Wi-Fi 恢复后请重试。",
  "This device’s kitchen display sign-in can no longer be confirmed. Use Hand over / sign out, then start the kitchen display again.":
    '已无法确认本设备的厨房屏登录。请使用"交接 / 退出"，然后重新启动厨房屏。',
  "This dish was finished too long ago to remake. Close the old order instead.":
    "这道菜完成太久，无法重做。请关闭旧订单。",
  "This email already has an open invitation.": "此邮箱已有一个未完成的邀请。",
  "This file couldn't be read as a photo. Try another one.": "无法把这个文件识别为照片。请换一个。",
  "This ingredient does not exist or is not active.": "该配料不存在或未启用。",
  "This inventory item does not exist for the selected Brand.": "所选品牌中不存在此库存品项。",
  "This is an opening hours change. Approve it (on your own as sole operator, when that applies) and publish it on Hours & ordering.":
    '这是营业时间更改。请批准（适用时作为独立经营者自行批准）并在"营业时间与点单"中发布。',
  "This item is no longer sold by the Brand.": "品牌已不再售卖此商品。",
  "This location already has an open count. Finish or cancel it first.":
    "这个库位已有未完成的盘点。请先完成或取消它。",
  "This location no longer exists in the selected Store.": "所选门店中已不存在这个库位。",
  "This menu does not exist for the Brand.": "品牌中不存在此菜单。",
  "This opening count does not exist for the selected Store.": "所选门店没有这份期初盘点。",
  "This option set does not exist for the Brand.": "品牌中不存在此选项组。",
  "This option set is archived; remove it from the product.": "这个选项组已归档；请从商品中移除。",
  "This order can no longer be cancelled. Close to refresh it.": "这笔订单已无法取消。关闭以刷新。",
  "This order can no longer be closed. Refresh the queue.": "这笔订单已无法关闭。请刷新队列。",
  "This order can no longer be paid (released or changed). Refund the card machine payment if you charged it.":
    "这笔订单已无法付款（已释放或已变更）。如果已在刷卡机上收款，请退款。",
  "This order changed since it was shown. Close to refresh it, then cancel again if needed.":
    "显示后这笔订单已变更。关闭以刷新，如有需要再取消一次。",
  "This order changed since it was shown. Close to refresh it, then try again if needed.":
    "显示后这笔订单已变更。关闭以刷新，如有需要再试一次。",
  "This order changed since the list was loaded. The list is refreshing; accept again if it still waits.":
    "列表加载后这笔订单已变更。列表正在刷新；如果它仍在等待，请再次接单。",
  "This order changed while it was loading. Refresh to see the latest.":
    "加载期间这笔订单已变更。请刷新查看最新内容。",
  "This order changed. Close this and refresh the list before handing over.":
    "这笔订单已变更。请关闭此窗口并刷新列表后再交付。",
  "This order could not be priced. Check the items and options and send again.":
    "这笔订单无法定价。请检查商品和选项后重新发送。",
  "This order didn't go through and nothing was charged. Send it again.":
    "这笔订单没有成功，也没有收费。请重新发送。",
  "This order from an earlier day is finished, but ingredients are still set aside for it because the kitchen started it and never marked it done. Mark it done on the kitchen board.":
    "这笔较早营业日的订单已完成，但由于厨房开始制作后从未标记完成，仍为它保留着配料。请在厨房看板上标记完成。",
  "This order from an earlier day is finished, but ingredients are still set aside for it, so they cannot be sold. Release them to put them back into stock.":
    "这笔较早营业日的订单已完成，但仍为它保留着配料，因此不能售卖。请释放配料，退回库存。",
  "This order has no paid payment yet.": "这笔订单还没有已付款的付款。",
  "This order is already paid. Check Orders before charging again.":
    "这笔订单已付款。再次收款前请先查看订单页。",
  "This order is no longer waiting for a card-machine payment (paid or released). The list will update.":
    "这笔订单已不在等待刷卡机付款（已付款或已释放）。列表会更新。",
  "This order is not at the selected Store.": "这笔订单不属于所选门店。",
  "This order is still being sent. Wait a moment, then send again to see it.":
    "这笔订单仍在发送中。请稍等，再次发送以查看它。",
  "This order link is not valid.": "这个订单链接无效。",
  "This order was already accepted or closed. Refresh to see it.":
    "这笔订单已被接单或已关闭。请刷新查看。",
  "This order was taken at the counter, so no pickup code was sent. Call the order number and hand it over to the customer who answers.":
    "这笔订单是在柜台下单的，因此没有发送取餐码。请叫单号，交给应答的顾客。",
  "This order's stock was reserved before per-item tracking, so its items cannot be cancelled one by one. Cancel the whole order instead.":
    "这笔订单的库存是在按商品跟踪之前预留的，因此不能逐项取消。请改为取消整笔订单。",
  "This page could not be shown. Reload to try again. If you were in the middle of something, check it after reloading before doing it again.":
    "此页面无法显示。请重新加载重试。如果你正在操作中，重新加载后请先核对再重做。",
  "This page didn't load": "此页面没有加载出来",
  "This page shows one authorized Store queue, up to 50 records at a time. Filtering controls are unavailable here. An empty page does not establish source-workflow finality.":
    "此页面显示一个已授权门店的队列，每次最多 50 条记录。此处不提供筛选控件。空白页面不代表来源流程已完成。",
  "This person also holds Brand roles (all Stores). Only someone who manages Brand staff can remove them; ask the Owner.":
    "此人还持有品牌角色（所有门店）。只有管理品牌员工的人才能移除；请联系店主。",
  "This photo is larger than 10 MB. Choose a smaller one.": "这张照片超过 10 MB。请选择小一点的。",
  "This photo is too small or too narrow. Use one at least 480 pixels on its shorter side.":
    "这张照片太小或太窄。请使用短边至少 480 像素的照片。",
  "This pickup is not at the selected Store.": "这笔取餐不属于所选门店。",
  "This price book does not exist for the Brand.": "品牌中不存在此价目表。",
  "This product does not exist for the Brand.": "品牌中不存在这个商品。",
  "This receipt does not exist for the selected Store.": "所选门店没有这张收货单。",
  "This receipt has already been voided.": "这张收货单已作废。",
  "This recipe does not exist for the Brand.": "品牌中不存在此配方。",
  "This record has already been reviewed.": "这条记录已经审核过。",
  "This refund changed since it was shown. Refresh the list.": "显示后这笔退款已变更。请刷新列表。",
  "This refund changed. Review it again.": "这笔退款已变更。请重新核查。",
  "This refund was already declined. Refresh the list.": "这笔退款已被拒绝。请刷新列表。",
  "This refund was already sent, so it can no longer be declined. Refresh the list.":
    "这笔退款已发送，不能再拒绝。请刷新列表。",
  "This refund was declined. Refresh the list.": "这笔退款已被拒绝。请刷新列表。",
  "This remake is already done or cancelled. The board has been refreshed.":
    "这次重做已完成或已取消。看板已刷新。",
  "This review refers to an earlier saved draft, not the current edited version.":
    "此审核针对的是之前保存的草稿，而不是当前编辑的版本。",
  "This round can no longer be cancelled. Close to refresh it.": "这一轮已无法取消。关闭以刷新。",
  "This round is no longer waiting for a card-machine payment. The order list will update.":
    "这一轮已不在等待刷卡机付款。订单列表会更新。",
  "This round's stock was reserved before per-item tracking, so its items cannot be cancelled one by one. Cancel the whole round instead.":
    "这一轮的库存是在按商品跟踪之前预留的，因此不能逐项取消。请改为取消整轮。",
  "This screen signs out at {at} (in {at2}) because it hasn’t been used.":
    "此屏幕因无人使用，将在 {at}（{at2}后）退出登录。",
  "This screen's sign-in has ended; nothing was sent.": "此屏幕的登录已结束；未发送任何内容。",
  "This setup goes back to the receipt template the Store started with.":
    "此设置将恢复使用门店开业时的收据模板。",
  "This setup uses the receipt template the Store issues receipts with today.":
    "此设置使用门店目前开收据所用的模板。",
  "This sign-in check has ended.": "这次登录检查已结束。",
  "This sign-in has ended (signed out here or on another screen).":
    "这次登录已结束（在此或另一块屏幕上退出了登录）。",
  "This staff member is not assigned to the selected Store.": "这位员工未分配到所选门店。",
  "This stays here until you add your name.": "在你添加名字之前，这条提示会一直显示。",
  "This step is not possible in the count's current state.": "盘点当前状态下不能执行这一步。",
  "This step is not possible in the menu's current state.": "菜单当前状态下不能执行这一步。",
  "This step is not possible in the price book's current state.":
    "价目表当前状态下不能执行这一步。",
  "This step is not possible in the product's current state.": "商品当前状态下不能执行这一步。",
  "This step is not possible in the recipe's current state.": "配方当前状态下不能执行这一步。",
  "This store": "本门店",
  "This table can't be closed yet. Close out its open rounds first.":
    "这张桌台还不能关闭。请先结束其未完成的轮次。",
  // b63 (F35, F31): what still stops closing a table paying at the end, in one line.
  // b63 (F34): a table seated with nothing ordered closes from accent words.
  "Guests left — close table": "客人走了，关台",
  "Close after every dish is served and the bill is paid.": "菜上齐、账结清后再关台。",
  "No new rounds while checking out. To add dishes, cancel checkout first.":
    "结账中不能加菜。要加菜，先取消结账。",
  "No new rounds on a paid bill. New dishes start a new bill once the table is closed.":
    "已付的账不能再加菜。关台后再点，会开一张新账单。",
  "Serve the remaining dishes, then close the table.": "先把剩下的菜上齐，再关台。",
  "This table can't be closed yet:": "这张桌台还不能关闭：",
  "This table can't take an order now": "这张桌台目前不能点单",
  "Another staff member is sending a round for {value} right now. Nothing of this order was sent or charged, and it is still here: send it again in a moment.":
    "另一位员工正在为{value}发送一轮。这张单没有发送，也没有收款，仍保留在这里，请稍等片刻再发送。",
  "This round for {value} wasn't sent, but its dishes are still in the table's cart, or already went out with another round from the table. This order was cleared so nothing is sent twice. Check the table's unsent dishes above and its order, then send only what is still missing.":
    "{value}的这一轮没有发送，但它的菜仍在这桌的购物车里，或已随这桌的另一轮送出。为避免重复下单，这张单已清空。请先查看上方这桌还没送出的菜和这桌的订单，只补发仍缺少的菜。",
  "The guests this order was taken for have left {value}, and the table has been cleared or seated again. Nothing was sent or charged. Check the order with the guests at the table now before sending it for them, or start over.":
    "这张单点菜时的那桌客人已经离开{value}，这张桌台已清台或换了一桌客人。这张单没有发送，也没有收款。请先和现在这桌客人核对这张单，再替他们发送；或者重新点单。",
  "Send it for the guests at the table now": "替现在这桌客人发送",
  "this table": "这张桌台",
  "Couldn't check who is at the table now. Check the connection and try again. Nothing was sent or charged.":
    "暂时无法确认这张桌台现在坐的是哪桌客人。请检查网络后重试。这张单没有发送，也没有收款。",
  "Start over": "重新点单",
  "This table changed since the page loaded. The list is refreshed; check it and try again.":
    "此页面加载后这张桌台已变更。列表已刷新；请核对后重试。",
  "This table has no table QR code yet": "这张桌台还没有桌台二维码",
  "This table's order wasn't found at this store. Refresh the tables and try again.":
    "在本店没有找到这张桌台的订单。请刷新桌台后重试。",
  "This tablet": "这台平板",
  "This tablet can't reach the store system, and PINs need the connection. Check the Wi-Fi or network cable, then try again. Once the connection is back, you can also sign in with your account.":
    "这台平板无法连接门店系统，而 PIN 需要网络。请检查 Wi-Fi 或网线后重试。网络恢复后，你也可以用你的账号登录。",
  "This tablet is already set up. The page is refreshed.": "这台平板已设置。页面已刷新。",
  "This tablet is set up as “{label}”.": '这台平板已设置为"{label}"。',
  "This tablet is set up as “{label}”. Staff can now switch to themselves here with their PIN.":
    '这台平板已设置为"{label}"。员工现在可以在这里用 PIN 换成自己。',
  "This tablet isn't set up for staff PINs": "这台平板未设置员工 PIN",
  "This template has not been checked by a tax or legal professional.":
    "此模板尚未经过税务或法律专业人士核对。",
  "This template has not been published for this Store's language yet. The saved selection is kept.":
    "此模板尚未为本门店的语言发布。已保存的选择会保留。",
  "This ticket belongs to today's business day. Finish it on the board instead.":
    "这张票据属于今天的营业日。请在看板上完成它。",
  "This ticket is from {day} — continue?": "这张票据来自 {day} — 继续吗？",
  "This version was submitted for review and can no longer change. Refresh, then withdraw it or start a revision to change it.":
    "此版本已提交审核，不能再更改。请刷新，然后撤回或开始修订以更改它。",
  "This was already recorded. Refresh and check before trying again.":
    "这已经记录过。重试前请先刷新并核对。",
  "This waste record does not exist for the selected Store.": "所选门店没有这条报损记录。",
  "This work item is not at the selected Store.": "这个工作项不属于所选门店。",
  "This {what} was already refunded in full; nothing more will be refunded.":
    "这{what}已全额退款；不会再退款。",
  Thursday: "星期四",
  "Ticket closed": "票据已关闭",
  "Ticket not closed": "票据未关闭",
  "Time zone": "时区",
  "Time zone, business day start, service modes, opening hours, order limits and the receipt template not set in this setup: the live Store’s are used when you choose “Use the live Store’s settings”.":
    '此设置中未设置的时区、营业日开始时间、服务方式、营业时间、订单限制和收据模板：选择"使用当前门店的设置"时会使用当前门店的。',
  "Times are in {timeZone}. The business day starts at {value}.":
    "时间使用{timeZone}。营业日从 {value} 开始。",
  Timezone: "时区",
  Tip: "小费",
  "Tip amount ($)": "小费金额（$）",
  Tips: "小费",
  "Tips are recorded with each payment. The system does not record which staff member earned them; share them by your own tip-out rules.":
    "小费随每笔付款记录。系统不记录小费属于哪位员工；请按你们自己的小费分配规则分配。",
  "Tips by day and payment": "按天和付款方式的小费",
  To: "至",
  "To charge": "应收",
  "To create a custom role, open a role and duplicate it, then adjust its permissions.":
    "要创建自定义角色，请打开一个角色并复制，然后调整其权限。",
  "To create a new configuration, save the setup again (Save as draft, it then builds on the latest configuration), then create it.":
    "要创建新配置，请再次保存设置（存为草稿，它会基于最新配置），然后创建。",
  "To keep the hours the Store opens with today, choose “Use the live Store’s opening hours” and save the setup draft before sending or publishing it.":
    '要保留门店目前的营业时间，请选择"使用当前门店的营业时间"，并在提交或发布前存为草稿。',
  Today: "今天",
  "Today hours": "今天的营业时间",
  "Today so far": "今天截至目前",
  "Today so far (": "今天截至目前（",
  "Today · {text}": "今天 · {text}",
  "Today's payments are checked against the payment provider after the business day ends. Look at the result when you open.":
    "营业日结束后，会将今天的付款与支付方核对。开店时请查看结果。",
  "Too many wrong PINs. {name}'s PIN is locked until {until}. Ask a manager to reset it, or sign in with your account.":
    "输错 PIN 次数太多。{name}的 PIN 已锁定至 {until}。请店长重置，或用你的账号登录。",
  "Too many wrong codes for this order. Check the customer in person instead: the order number with the name or the last four digits of the phone on the order.":
    "这笔订单输错取餐码的次数太多。请改为当面核对：单号以及订单上的名字或手机号后四位。",
  "Too many wrong codes · check in person": "输错取餐码次数太多 · 请当面核对",
  "Too many wrong codes. Try again in {value} minute(s).": "输错次数太多。请 {value} 分钟后重试。",
  "Too many wrong codes. Wait a few minutes before trying again.": "输错次数太多。请等几分钟再试。",
  "Too many wrong pickup codes were entered for this order, so code checks are locked.":
    "这笔订单输错取餐码的次数太多，取餐码核验已锁定。",
  "Toronto, Ottawa and Montréal": "多伦多、渥太华和蒙特利尔",
  Total: "合计",
  "Total after cancelled rounds": "扣除已取消轮次后的合计",
  "Total collected": "收款合计",
  "Total refunded": "已退款合计",
  "Total after refunds": "退款后合计",
  "Refund on its way": "正在退回客人的卡",
  Totals: "合计",
  "Totals grow until the business day closes; the settlement run happens after that.":
    "营业日结束前合计会持续增加；结算运行在那之后进行。",
  "Track stock for this item": "跟踪此品项的库存",
  Tracking: "跟踪",
  "Tracking {value}": "跟踪{value}",
  "Transfer order host": "转让订单主持人",
  "Transfer the dining host": "转让堂食主持人",
  "Transferring…": "正在转让…",
  "Try again": "重试",
  "Try closing again": "再次尝试关台",
  "Try confirming again": "再次尝试确认",
  "Try the check again": "再次核对",
  "Trying again automatically.": "正在自动重试。",
  Tuesday: "星期二",
  "Turn off": "关闭",
  "Turn off code": "关闭桌台二维码",
  "Turn off sole operator": '关闭"独立经营者"',
  "Turn off the code for table {stableLabel}?": "关闭桌台 {stableLabel} 的码？",
  "Turn on sole operator": '开启"独立经营者"',
  "Turned off": "已关闭",
  "Turned on by mistake": "误开",
  "Turned {value} by {value2} · {value3} ·": "由{value2}{value} · {value3} ·",
  Type: "类型",
  "Unable to load": "无法加载",
  "Unable to load current service status. Check your connection and refresh.":
    "无法加载当前服务状态。请检查网络后刷新。",
  "Unable to refresh this information. Try again.": "无法刷新这些信息。请重试。",
  Unassigned: "未指派",
  Unavailable: "不可用",
  "Unavailable — not zero": "不可用 — 并非为零",
  Unclaimed: "未认领",
  Unit: "单位",
  "Unit cost": "单位成本",
  "Unit cost ($)": "单位成本（$）",
  "Unit cost per": "单位成本，每",
  "Unit or suite (optional)": "单元或套房（可选）",
  "Units and tracking": "单位和跟踪",
  Unknown: "未知",
  "Unmatched charge refund": "未匹配扣款的退款",
  "Unnamed tax classification": "未命名的税类",
  "Unnamed tax class{value}: {value2}": "未命名的税类{value}：{value2}",
  "Unpaid dine-in round": "未付款的堂食轮次",
  "Unpaid rounds": "未付款轮次",
  Unresolved: "未解决",
  Up: "上移",
  "Up to {perOptionMaximum} of each, {total} in total{need}":
    "每项最多 {perOptionMaximum}，共 {total}{need}",
  Updated: "已更新",
  "Updated {value}": "更新于 {value}",
  "Edit hours": "修改营业时间",
  "Change opening hours": "修改营业时间",
  "Reload saved hours": "重新读取已保存的营业时间",
  "Save your change for approval. Guests keep seeing the hours above until it is approved and goes live.":
    "保存后等待审批。在批准并生效之前，客人看到的仍是上面的营业时间。",
  "Hours guests see now": "客人现在看到的时间",
  "Special dates and holidays:": "特殊日期和节假日：",
  "Special dates and holidays: none coming up.": "特殊日期和节假日：接下来没有。",
  "Changes waiting for approval: none.": "等待审批的修改：没有。",
  "Changes waiting for approval: 1.": "等待审批的修改：1 个。",
  "Changes waiting for approval: none. A saved change has not been sent for approval yet.":
    "等待审批的修改：没有。有一个已保存的修改还没提交审批。",
  "Changes waiting for approval: none. An approved change is not live yet.":
    "等待审批的修改：没有。有一个已批准的修改还没生效。",
  "business day starts {time}": "营业日从 {time} 开始",
  "While paused, no new orders come in. Paid orders and seated tables carry on.":
    "暂停期间不接新单；已付款的单和有客的桌不受影响。",
  "How long (minutes)": "暂停多久（分钟）",
  "Which services": "哪些服务",
  "No pause now.": "现在没有暂停。",
  "Paused now": "正在暂停",
  "How dine-in guests pay": "堂食怎么付款",
  "Updating availability…": "正在更新可用性…",
  "Updating the table…": "正在更新这桌…",
  "Updating remake": "正在更新重做",
  "Upload media": "上传媒体",
  "Uploading photo…": "正在上传照片…",
  Urgent: "紧急",
  "Use 120 characters or fewer.": "请不要超过 120 个字符。",
  "Use 160 characters or fewer.": "请不要超过 160 个字符。",
  "Use 80 characters or fewer.": "请不要超过 80 个字符。",
  "Use a JPEG, PNG or WebP photo.": "请使用 JPEG、PNG 或 WebP 格式的照片。",
  "Use a name staff will recognise. You can rename it later; products and fees keep using it.":
    "请使用员工认得出的名称。之后可以重命名；商品和费用会继续使用它。",
  "Use at this Store": "在本店使用",
  "Use letters and spaces only.": "只能使用字母和空格。",
  "Use letters, digits and ordinary punctuation only (no # * _ < >).":
    "只能使用字母、数字和普通标点（不能用 # * _ < >）。",
  "Use letters, spaces and punctuation only.": "只能使用字母、空格和标点。",
  "Use plain words only: no links and none of these characters: < > { }":
    "请只使用普通文字：不要包含链接，也不要使用这些字符：< > { }",
  "Use published receipt template": "使用已发布的收据模板",
  "Use saved {value}": "使用已保存的{value}",
  "Use service settings from": "服务设置来源",
  "Use the live Store’s opening hours": "使用当前门店的营业时间",
  "Use the live Store’s settings": "使用当前门店的设置",
  "Use the receipt template the Store started with": "使用门店开业时的收据模板",
  "Use this for a ticket that was dealt with in real life but never cleared from this screen. The kitchen's record stays in the history.":
    "用于实际已处理、但从未从此屏幕清除的票据。厨房记录会保留在历史中。",
  "Use this recipe": "使用此配方",
  "Use this when a code is lost, stolen or copied. The old code stops working at once; only this table changes. If the sticker is only damaged, print it again instead.":
    "用于码丢失、被盗或被复制时。旧码会立即失效；只有这张桌台会变化。如果只是贴纸损坏，请改为重新打印。",
  "Use up to 80 letters, spaces and punctuation.": "最多 80 个字母、空格和标点。",
  "Use your work email, your password and the code from your authenticator app.":
    "使用工作邮箱、密码和验证器应用中的验证码。",
  "Use “Record waste” to log what was thrown away.": '使用"记录报损"登记丢弃的东西。',
  "Used by": "使用者",
  "Used by SKUs": "使用此配方的 SKU",
  "Used more than was counted": "使用量多于清点数",
  "Used on": "用于",
  Valid: "有效",
  "Valid through": "有效期至",
  "Valid until": "有效期至",
  "Validate configuration": "校验配置",
  "Validate overlap": "校验重叠",
  "Validate saved draft": "校验已保存的草稿",
  "Validate step": "校验步骤",
  Value: "价值",
  "Vancouver, British Columbia": "温哥华，不列颠哥伦比亚省",
  "Verification is not set up for you yet. Ask the store owner to add your authenticator app.":
    "你还没有设置验证。请店主添加你的验证器应用。",
  "Verification was not accepted": "验证未被接受",
  "Verified until": "验证有效至",
  "Verified. Try again now.": "已验证。请现在重试。",
  Verify: "验证",
  "Verify for the owner's approval": "为店主批准进行验证",
  "Verify it's you": "验证身份",
  "Verify pickup proof and record handoff": "核验取餐凭证并记录交付",
  "Verify to approve": "验证后批准",
  "Verify to approve on your own": "验证后自行批准",
  "Verify to turn it {value}": "验证后{value}",
  Version: "版本",
  "Version {configurationVersion} declined. It can no longer be approved or published.{value}":
    "版本 {configurationVersion} 已拒绝。它不能再被批准或发布。{value}",
  "Version {configurationVersion} was created from this saved setup and is {value}. To change the Store again, change the setup and save it, then create a new configuration.":
    "版本 {configurationVersion} 是根据这份已保存的设置创建的，目前{value}。要再次更改门店，请修改设置并保存，然后创建新配置。",
  "Version {configurationVersion} was {value}{value2}":
    "版本 {configurationVersion} 已{value}{value2}",
  "Version {configurationVersion} withdrawn. It can no longer be approved or published.{value}":
    "版本 {configurationVersion} 已撤回。它不能再被批准或发布。{value}",
  "Version {configurationVersion} · {lifecycle}": "版本 {configurationVersion} · {lifecycle}",
  "Version {configurationVersion} · {value}": "版本 {configurationVersion} · {value}",
  "Version {configurationVersion}, created from saved setup{value}. {value2} Once approved, you can publish it to the live Store.":
    "版本 {configurationVersion}，根据已保存的设置创建{value}。{value2}批准后可以发布到当前门店。",
  "Version {configurationVersion}, made by someone else, is {value}. A new configuration cannot be created until it is approved and published, or declined. Declining keeps it in the history; the person who made it can make a new change.":
    "由其他人提出的版本 {configurationVersion} 目前{value}。在它被批准并发布或被拒绝之前，不能创建新配置。拒绝会保留记录；提出者可以提出新的更改。",
  "Version {configurationVersion}: opening hours and dated closures as shown above. Once approved, publish it to change the hours customers see.":
    "版本 {configurationVersion}：营业时间和特定日期停业如上所示。批准后发布，才会更改顾客看到的营业时间。",
  "View and accept orders, staff-entered orders, pickup handoff, waste records and items sold out today":
    "查看和接受订单、员工录入的订单、取餐交付、报损记录以及今天售罄的商品",
  "View and manage": "查看与管理",
  "View charge details": "查看扣款详情",
  "View exceptions": "查看异常",
  "View only": "仅查看",
  "View only on this screen": "此屏幕仅查看",
  "View order": "查看订单",
  "View orders": "查看订单",
  "View pickups": "查看取餐",
  "View serving progress": "查看上桌进度",
  "View tables": "查看桌台",
  "View the posted count": "查看已过账的盘点",
  "View today": "查看今天",
  "Void reason": "作废原因",
  "Void receipt": "作废收货单",
  "Void record": "作废记录",
  "Void this receipt": "作废这张收货单",
  Voided: "已作废",
  "Voided ({reasonCode})": "已作废（{reasonCode}）",
  "Voiding removes the received quantities from stock. It is refused once that stock was used or reserved.":
    "作废会从库存中扣除已收数量。如果这些库存已被使用或预留，则会被拒绝。",
  "Waited too long": "等待太久",
  Waiting: "等待中",
  "Waiting for an Owner to post the opening stock.": "等待店主过账期初库存。",
  "Waiting for another administrator.": "等待另一位管理员。",
  "Waiting for another manager to review.": "等待另一位店长审核。",
  "Waiting for approval": "等待批准",
  "Waiting for approval by someone holding menu approval.": "等待持有菜单审批权限的人批准。",
  "Waiting for reviews": "等待审核",
  "Waiting for staff": "等待员工",
  "Waiting for card-machine payment": "等刷卡机收款",
  "Waiting for the guest to pay": "等客人付款",
  "Waiting for {assigneeReference} to start counting.": "等待{assigneeReference}开始清点。",
  Waste: "报损",
  "Waste is unavailable": "报损暂不可用",
  "Waste record": "报损记录",
  "Waste record · {record}": "报损记录 · {record}",
  "Waste recorded": "已记录报损",
  "Waste records": "报损记录",
  "We could not confirm the change. Try again — it is published once.":
    "无法确认更改。请重试 — 只会发布一次。",
  "We could not confirm the result. Retry the same request: anything already marked served will not be marked twice.":
    "无法确认结果。请重试同一请求：已标记上桌的不会重复标记。",
  "We could not confirm the save. Try again — it is recorded once.":
    "无法确认保存。请重试 — 只会记录一次。",
  "We couldn't check your sign-in. Check your connection and try again.":
    "无法检查你的登录。请检查网络后重试。",
  "We couldn't confirm every round was closed out (the connection may have dropped). Try again; nothing is cancelled or refunded twice.":
    "无法确认每一轮都已结束（网络可能断开了）。请重试；不会重复取消或退款。",
  "We couldn't confirm it's you.": "无法确认是你。",
  "We couldn't confirm it's you. Try again, or ask a manager if it keeps happening.":
    "无法确认是你。请重试；如果一直如此，请找店长。",
  "We couldn't confirm the email went out. Resend the invitation.":
    "无法确认邮件已发出。请重新发送邀请。",
  "We couldn't confirm whether this was done. Try again: the same request is sent, so it won't happen twice.":
    "无法确认是否已完成。请重试：会发送同一请求，不会重复执行。",
  "We couldn't reach the server to confirm whether the order was closed, even after checking again. Check this device's connection, then retry: it reports what already happened and nothing is done twice.":
    "多次检查后仍无法连接服务器确认订单是否已关闭。请检查本设备网络后重试：重试会报告已发生的结果，不会重复执行。",
  "We couldn't reach the server to confirm whether the table was closed, even after checking again. Check this device's connection, then press Try closing again: it reports what already happened and nothing is done twice.":
    '多次检查后仍无法连接服务器确认桌台是否已关闭。请检查本设备网络，然后按"再次尝试关台"：它会报告已发生的结果，不会重复执行。',
  "We couldn't sign you in. If you were invited, sign in with the email address the invitation was sent to; an invitation expires 7 days after it was sent. If it keeps happening, ask your manager.":
    "无法让你登录。如果你是受邀加入的，请用邀请发送到的邮箱登录；邀请在发送 7 天后过期。如果一直如此，请找店长。",
  "Website (optional)": "网站（可选）",
  Wednesday: "星期三",
  "Weekly hours": "每周营业时间",
  "Weekly hours are not configured.": "未设置每周营业时间。",
  "Weekly times are in the store’s timezone chosen in step 2. Wait times are in whole minutes, up to 24 hours (1,440 minutes).":
    "每周时间使用第 2 步中选择的门店时区。等待时间为整数分钟，最长 24 小时（1,440 分钟）。",
  What: "内容",
  "What choosing an option does to each size's recipe — for stock, cost, kitchen and the allergens customers see. A change needs a cost review and a food-safety review by two people other than its author, then publication. A choice listed from the Menu page at a Brand with one Store, or by the Brand's owner, and a change reviewed by a sole operator are approved by that one person; their reviews say so. Source as of":
    "选择某个选项会如何改变每个规格的配方 — 涉及库存、成本、厨房以及顾客看到的过敏原。更改需由作者以外的两个人分别进行成本审核和食品安全审核，然后发布。只有一家门店的品牌从菜单页上架的选项、品牌老板上架的选项，以及唯一操作人审核的更改，由这一个人批准，审核记录会注明。数据截至",
  "given alone as sole operator": "以唯一操作人身份单独审核",
  "Your sign-in on this screen has ended, so this page wasn't read. Sign in again to keep working. Nothing you saved is affected.":
    "这台设备上的登录已结束，所以这个页面没有读取。请重新登录后继续工作。你已保存的内容不受影响。",
  "Your sign-in on this screen has ended, so this wasn't sent. Sign in again, then try again.":
    "这台设备上的登录已结束，所以这次没有发送。请重新登录，然后再试一次。",
  "given alone when listing from the Menu page (the Brand had one Store then)":
    "从菜单页上架时单独审核（当时品牌只有一家门店）",
  "given alone by the Brand's owner when listing from the Menu page":
    "品牌老板从菜单页上架时单独审核",
  "Change allergens on the Menu page": "在菜单页修改过敏原",
  "Track stock for this choice": "按库存记录此选项",
  "Saving replaces the allergens answered on the Menu page for this choice: customers then see the chosen ingredient's allergens, and stock counts it.":
    "保存后，此选项在菜单页填写的过敏原会被替换：顾客将看到所选食材的过敏原，库存也会扣减它。",
  "What choosing it does": "选择后的效果",
  "What customers see": "顾客看到的内容",
  "What customers will see": "顾客将看到的内容",
  "What customers will see for this version could not be shown. Refresh before approving or publishing.":
    "无法显示此版本顾客将看到的内容。批准或发布前请先刷新。",
  "What each option adds to a product's price, for every size, pickup and dine-in. Enter 0 for no charge. {value} An option without a published price cannot be ordered. Source as of":
    "每个选项为商品价格增加的金额，适用于每种规格、自取和堂食。不收费请输入 0。{value}没有已发布价格的选项不能点。数据截至",
  "What happened (required)": "发生了什么（必填）",
  "What happened to it?": "它最后怎么样了？",
  "What is refunded could not be checked. The customer gets back whatever is left of this {what}'s payment, including tip.":
    "无法核对退款金额。顾客会拿回这{what}付款的剩余部分，包括小费。",
  "What to do:": "处理方法：",
  "What was thrown away, where, and why. It leaves stock as soon as you record it.":
    "丢弃了什么、在哪里、为什么。记录后会立即从库存扣除。",
  "When it takes effect": "生效时间",
  "When stock would go negative": "库存将变为负数时",
  "When the guests have left and everything is paid, close the table. Ordering at this table stops, its order is closed and the table is free for the next party.":
    "顾客离开且全部付清后，请关台。这张桌台停止点单，其订单关闭，桌台可接待下一桌。",
  "When this menu is published, customers at this Store won't see these items until they are offered here: ":
    "此菜单发布后，在本店提供之前，本店顾客不会看到这些商品：",
  "When you open": "开店时",
  "When you stop taking orders, pause online ordering so guests can't order after close.":
    "停止接单时，请暂停线上点单，以免顾客在打烊后下单。",
  Where: "地点",
  "Where this Store keeps its stock. Source as of": "本门店存放库存的地方。数据截至",
  "Whitehorse, Yukon": "怀特霍斯，育空地区",
  "Who's working?": "现在谁在上班？",
  "Whole milk": "全脂牛奶",
  "Why approval is needed": "需要批准的原因",
  "Why does it need to be made again?": "为什么需要重新制作？",
  "Why is it no longer needed?": "为什么不再需要？",
  "Why the code can't be shown": "无法出示取餐码的原因",
  "Why:": "原因：",
  "Winnipeg, Manitoba": "温尼伯，曼尼托巴省",
  "Withdraw my change": "撤回我的更改",
  "Withdraw my request": "撤回我的申请",
  "Withdraw reason": "撤回原因",
  "Withdraw request": "撤回申请",
  "Withdraw to make changes": "撤回以修改",
  "Withdraw version {configurationVersion}": "撤回版本 {configurationVersion}",
  "Withdrawn, will not be published": "已撤回，不会发布",
  "Withdrawn. Edit the new draft and submit it for review again.":
    "已撤回。请编辑新草稿并重新提交审核。",
  "Within the last 3 days. The order is marked “Recorded after outage” and its payment counts on the day it was paid.":
    '限最近 3 天内。订单会标记为"停电/断网后补录"，其付款计入实际付款当天。',
  "Without {from}": "不含{from}",
  "Work email": "工作邮箱",
  "Work item": "工作项",
  "Work item changed": "工作项已变更",
  "Work item created": "工作项已创建",
  "Work item detail": "工作项详情",
  "Work item history": "工作项记录",
  "Work item milestones": "工作项节点",
  "Work item unavailable": "工作项暂不可用",
  "Work state": "工作状态",
  "Working…": "正在处理…",
  "Works until": "有效至",
  Workspace: "工作台",
  "Workspace overview": "工作台概览",
  "Write a receipt template and preview the standard fields it shows. Saving keeps it as a draft: customer receipts do not change until it is published and chosen for this store under Published receipt template in Store setup. Saving does not mean a tax or legal professional has checked it.":
    '编写收据模板并预览它显示的标准字段。保存后为草稿：只有发布并在"门店设置"的"已发布收据模板"中为本店选中后，顾客收据才会变化。保存不代表已经过税务或法律专业人士核对。',
  "Write and revise recipe drafts": "编写和修订配方草稿",
  "Write the unit as “Unit 4” or “Suite 4” (no # * _ < >).":
    "单元号请写成“Unit 4”或“Suite 4”（不能用 # * _ < >）。",
  "Wrong item": "商品错误",
  Yes: "是",
  Yesterday: "昨天",
  "Yesterday · {text}": "昨天 · {text}",
  Yield: "产出",
  "Yield unit": "产出单位",
  You: "你",
  "You already gave the cost review": "你已经做过成本审核",
  "You already gave the food safety review": "你已经做过食品安全审核",
  "You and {who} must both confirm with an authenticator code again, then approve.":
    "你和{who}都需要再次用验证器验证码确认，然后批准。",
  "You are editing your own change (version {configurationVersion}, {value}). Saving again replaces it; it then needs to be sent and approved again.":
    "你正在编辑你自己的更改（版本 {configurationVersion}，{value}）。再次保存会替换它；之后需要重新提交并批准。",
  "You asked for this refund and you are the only person who can approve refunds at this store (sole operator). Check it before approving it yourself: order {orderNumber}, {amountMinor}, {reasonCode}. It will be recorded as approved by you alone and shown at day-end settlement.":
    "这笔退款由你申请，而你是本店唯一可以批准退款的人（独立经营者）。自行批准前请先核对：{orderNumber} 号单，{amountMinor}，{reasonCode}。它会被记录为由你单独批准，并在日结中显示。",
  "You asked for this refund. Another owner or finance member must approve it.":
    "这笔退款由你申请。需由另一位店主或财务人员批准。",
  "You asked for this refund. Another owner or finance member must decide.":
    "这笔退款由你申请。需由另一位店主或财务人员决定。",
  "You can approve it once it is sent, or decline it here.": "提交后你可以批准它，也可以在此拒绝。",
  "You can go back to the receipt template the Store started with.":
    "你可以恢复使用门店开业时的收据模板。",
  "Your sign-in on this screen has ended, so this table's orders weren't checked. Sign in again to keep working.":
    "这台设备上的登录已结束，所以没有检查这张桌台的订单。请重新登录后继续工作。",
  "You can't check this table's orders with your current access. Ask an Owner or Store Manager to close it.":
    "以你当前的权限无法检查这张桌台的订单。请店主或店长关台。",
  "You cannot see this Store's payment methods.": "你无法查看这家门店的付款方式。",
  "You cannot change your own roles.": "你不能更改自己的角色。",
  "You chose to refund this order. The customer's payment is being refunded in full to their original payment method.":
    "你已选择为这笔订单退款。顾客的付款正在全额退回原付款方式。",
  "You didn't finish signing in. Try again when you're ready.": "你没有完成登录。准备好后请重试。",
  "You do not have permission to choose receipt templates. The saved selection is kept.":
    "你没有选择收据模板的权限。已保存的选择会保留。",
  "You do not have refund authority for this store.": "你没有本店的退款权限。",
  "You do not hold price approval.": "你没有价格审批权限。",
  "Your role can't do this. Ask the owner or a manager to give you access, or sign in as a staff member who can.":
    "你的角色不能做这项操作。请店主或店长给你开通，或换有权限的员工登录。",
  "Your role can't open this page. Ask the owner or a manager to give you access, or sign in as a staff member who has it.":
    "你的角色不能打开这个页面。请店主或店长给你开通，或换有权限的员工登录。",
  "You made or sent this change, so someone else with Owner access must approve it, or approve it on your own as sole operator.":
    "此更改由你提出或提交，因此需由另一位有店主权限的人批准，或由你作为独立经营者自行批准。",
  "You are recording this list": "这份清单由你记录",
  "You made this change": "此更改由你提出",
  "You made this change, so another person with Owner access must approve it. You cannot approve a change you made.":
    "此更改由你提出，因此需由另一位有店主权限的人批准。你不能批准自己提出的更改。",
  "You may view declarations but not record them.": "你可以查看申报，但不能记录。",
  "You recorded this list: someone else holding allergen list approval approves it.":
    "这份清单由你记录：需由另一位有过敏原清单审批权限的人批准。",
  "You requested this refund. Another manager must approve and send it.":
    "这笔退款由你申请。需由另一位店长批准并发送。",
  "You run this business alone (sole operator), so you may publish your own new prices after confirming it is you.":
    "你独自经营这家店（独立经营者），因此确认身份后可以发布你自己的新价格。",
  "You saved these changes or already gave one of their reviews, so another person who holds recipe review gives the remaining review — unless Sole operator is on and you are the only one who holds it.":
    '你保存了这些更改或已给出其中一项审核，因此由另一位持有配方审核权限的人给出剩余的审核 — 除非"独立经营者"已开启且你是唯一持有该权限的人。',
  "You saved this change": "这项更改是你保存的",
  "You signed in with a PIN. Confirm it's you with your authenticator app, or sign in with your account, to change your PIN.":
    "你是用 PIN 登录的。要更改 PIN，请用验证器应用确认身份，或用你的账号登录。",
  "You signed in with a PIN. Confirm it's you with your authenticator app, or sign in with your account, to do this.":
    "你是用 PIN 登录的。要执行此操作，请用验证器应用确认身份，或用你的账号登录。",
  "You signed in with a PIN. Confirm it's you with your authenticator app, or sign in with your account, to manage shared tablets and PINs.":
    "你是用 PIN 登录的。要管理共享平板和 PIN，请用验证器应用确认身份，或用你的账号登录。",
  "You submitted this version: someone else must approve it.": "此版本由你提交：需由另一人批准。",
  "You wrote or sent this template, so another person with Owner access must approve it.":
    "此模板由你编写或提交，因此需要另一位有店主权限的人批准。",
  "You wrote or sent this template, so another person with Owner access must approve it. Whether you may approve it on your own could not be checked; refresh to try again.":
    "此模板由你编写或提交，因此需要另一位有店主权限的人批准。无法检查你是否可以自行批准；请刷新重试。",
  "You wrote this version": "这个版本是你写的",
  "You wrote this version; two other reviewers decide.": "这个版本由你编写；由另外两位审核人决定。",
  "You're offline. Check the connection and try again; nothing was changed.":
    "你已离线。请检查网络后重试；没有任何更改。",
  "You're verified. You can go back to what you were doing.": "你已通过验证。可以回到刚才的操作。",
  "Your Brand’s own labels for how things are taxed, such as Prepared food, Alcohol or Fees. Each product, and each Store fee (service charge, delivery fee and tips), names one. No rates are set here: the tax configuration sets the rates for each classification, and Tax review shows them. Updated":
    '你的品牌自己定义的计税标签，例如"预制食品""酒类"或"费用"。每件商品以及每项门店费用（服务费、配送费和小费）都指定一个。这里不设置税率：税务配置为每个税类设定税率，"税务核对"会显示它们。更新于',
  "Your PIN couldn't be saved. Check the connection and try again.":
    "你的 PIN 未能保存。请检查网络后重试。",
  "Your PIN details couldn't be loaded. You can still set a new PIN.":
    "无法加载你的 PIN 信息。你仍可以设置新的 PIN。",
  "Your PIN is saved. Use it on this store's shared tablets.":
    "你的 PIN 已保存。请在本店的共享平板上使用。",
  "Your PIN is set.": "你的 PIN 已设置。",
  "Your PIN was reset. Set a new one.": "你的 PIN 已被重置。请设置新的 PIN。",
  "Your change waiting": "你的更改在等待",
  "Your check of the refund is recorded. Refresh the page to see whether the case is closed.":
    "你对退款的核对已记录。刷新页面查看案件是否已关闭。",
  "Your configuration waiting": "你的配置在等待",
  "Your name": "你的名字",
  "Your name could not be read or saved": "无法读取或保存你的名字",
  "Your name couldn't be saved. Check the connection and try again.":
    "你的名字未能保存。请检查网络后重试。",
  "Your name was already added. Ask a manager if it needs to change.":
    "你的名字已经添加过。如需更改，请找店长。",
  "Your previous Store is unchanged. After you verify, switch again.":
    "你之前的门店不变。验证后请再次切换。",
  "Your prices waiting for approval": "你的价格在等待批准",
  "Your role can't record payments. Ask the owner or a manager, or sign in as a staff member who can.":
    "你的角色不能记录付款。请找店主或店长，或换有权限的员工登录。",
  "You're signed out, or your role can't send table rounds. Sign in again or ask a manager. Sending the same round again never sends it twice.":
    "你已退出登录，或你的角色不能为餐桌下单。请重新登录或找店长。同一轮再发送一次也不会重复下单。",
  "Your role can't take counter orders. Ask the owner or a manager, or sign in as a staff member who can.":
    "你的角色不能进行柜台点单。请找店主或店长，或换有权限的员工登录。",
  "You're signed out, or your role can't do this. Sign in again, or ask the owner or a manager.":
    "你已退出登录，或你的角色不能做这项操作。请重新登录，或找店主或店长。",
  "Your session has ended. Sign in again, then approve.": "你的登录已结束。请重新登录后批准。",
  "This approval was refused just now. Nothing was approved and nothing was sent. Sign out and in, then try again; if it is still refused, ask the owner to check your role.":
    "这次批准被拒绝了，没有批准也没有发出。请退出再登录后重试；仍被拒绝请让店主检查你的角色。",
  "Couldn't approve just now. Nothing was approved or sent, and the guest has not been refunded. Press Approve and refund again.":
    "刚才没能批准。没有批准，也没有发出，顾客还没收到退款。请再按一次“批准并退款”。",
  "This decline was refused just now. Nothing was declined. Sign out and in, then try again; if it is still refused, ask the owner to check your role.":
    "这次拒绝没有成功，退款没有被拒绝。请退出再登录后重试；仍不成功请让店主检查你的角色。",
  "Couldn't decline just now. Nothing was declined. Press Decline again.":
    "刚才没能拒绝，退款没有被拒绝。请再按一次“拒绝”。",
  "Your session has ended. Sign in again, then decline.": "你的登录已结束。请重新登录后拒绝。",
  "Your sign-in has ended or doesn't allow this. Sign in again, then add your name.":
    "你的登录已结束或不允许此操作。请重新登录后添加名字。",
  "Your sign-in has ended or doesn't allow this. Sign in again, then set your PIN.":
    "你的登录已结束或不允许此操作。请重新登录后设置 PIN。",
  "Your sign-in may have ended.": "你的登录可能已结束。",
  "Your store asks every staff member for their name. Orders, refunds and other records show it, so your team can see who did what.":
    "你的门店要求每位员工填写名字。订单、退款和其他记录会显示它，让团队知道是谁做的。",
  "Your verification": "你的验证",
  "Your verification is more than 15 minutes old, so the approval was not recorded. Recover the request, verify again, then approve.":
    "你的验证已超过 15 分钟，因此批准未记录。请恢复请求，重新验证后再批准。",
  "Your verification is more than 15 minutes old, so the approval was not recorded. Verify again, then approve.":
    "你的验证已超过 15 分钟，因此批准未记录。请重新验证后再批准。",
  "Your verification is more than 15 minutes old. Verify again, then approve.":
    "你的验证已超过 15 分钟。请重新验证后再批准。",
  "Your version {configurationVersion} is {value}. {value2}":
    "你的版本 {configurationVersion} 目前{value}。{value2}",
  "You’re offline": "你已离线",
  "You’ve been signed out": "你已退出登录",
  Yukon: "育空地区",
  "a setting": "一项设置",
  address: "地址",
  "all Stores of the Brand": "品牌下所有门店",
  "all services": "所有服务",
  "all {onHand} of {name} is set aside for {openOrderCount}":
    "{name}的全部 {onHand} 都已为 {openOrderCount}预留",
  "allergen list approval": "过敏原清单审批",
  "an amount that could not be read": "无法读取的金额",
  "and now matches the payment provider's statement. Nothing more to do; both checks stay in the day's history.":
    "现在与支付方的对账单一致。无需再处理；两次核对都保留在当天的记录中。",
  "and now matches the payment provider. Nothing more to do; both checks stay in the store's history.":
    "现在与支付方一致。无需再处理；两次核对都保留在门店记录中。",
  "and tell BOP support.": "并告知 BOP 技术支持。",
  "another staff member": "另一位员工",
  "any number": "不限数量",
  approved: "已批准",
  "approved and published": "批准并发布",
  "approved by the owner alone.": "由店主单独批准。",
  "as recipe": "作为配方",
  "as soon as it is published": "发布后立即生效",
  "at {entry}: used {usedBeyondCount} more than counted.":
    "在{entry}：使用量比清点数多 {usedBeyondCount}。",
  "at {entry}: {onHand} in stock, {reserved} held for open orders —":
    "在{entry}：库存 {onHand}，未完成订单占用 {reserved} —",
  "check it and publish it yourself (Sole operator is on and you are the only person who holds price approval, so you verify with your authenticator code first)":
    '核对后自行发布（"独立经营者"已开启且你是唯一持有价格审批权限的人，因此需先用验证器验证码验证）',
  closed: "停业",
  configuration: "配置",
  contact: "联系方式",
  cost: "成本",
  "could not be read": "无法读取",
  "count the stock": "清点库存",
  "counter-section-{sectionReference}": "counter-section-{sectionReference}",
  "declaration out of date — declare again under Allergens": '申报已过期 — 请在"过敏原"中重新申报',
  "description changed": "描述已更改",
  "descriptions changed": "描述已更改",
  "different from the live Store": "与当前门店不同",
  "different from the live Store (see below)": "与当前门店不同（见下方）",
  "done and ready": "已做好",
  "e.g. Front counter": "例如 前台柜台",
  "each (portions sold as a size)": "个（按规格售卖的份数）",
  end: "结束",
  expired: "已过期",
  expires: "到期",
  "figures and tell the Owner.": "的数据并告知店主。",
  "finished, stock still set aside": "已完成，库存仍被占用",
  "first.": "创建一个。",
  "food safety": "食品安全",
  from: "来自",
  "have someone else who holds price approval publish it": "请另一位持有价格审批权限的人发布",
  hold: "持有",
  holds: "持有",
  in: "在",
  "in less than a minute": "不到一分钟后",
  "in {value} min": "{value} 分钟后",
  "internal pilot sign-in. A live store signs in with each staff member’s own account.":
    "正式门店每位员工用自己的账号登录。",
  interval: "时段",
  "invalid item cancellation answer": "商品取消的回应无效",
  "{order} from {day} is not today's order with the same number. Check it is the right ticket first.":
    "{day}的{order}不是今天同号的订单。请先确认是正确的票据。",
  it: "它",
  item: "项",
  "item removed": "项商品已移除",
  items: "项",
  "items removed": "项商品已移除",
  "its location": "其库位",
  "its professional review expires": "其专业审核到期",
  "its tax registration evidence expires": "其税务登记证明到期",
  "just now": "刚刚",
  "kept as saved": "保持已保存的值",
  "label:{stationLabel}": "label:{stationLabel}",
  "last orders {minutes} before closing": "打烊前 {minutes}停止点单",
  "leaves {machine} to refund on the card machine": "需在刷卡机上退款 {machine}",
  "lines counted": "行已清点",
  "menu approval": "菜单审批",
  "name changed": "名称已更改",
  "new item": "项新商品",
  "new items": "项新商品",
  "no price": "无价格",
  "no tax classification (tips are not taxed)": "无税类（小费不征税）",
  "no {name} is in stock": "{name}没有库存",
  none: "无",
  "not declared — declare under Allergens before publishing": '未申报 — 发布前请在"过敏原"中申报',
  "not set yet": "尚未设置",
  "not taxed": "不征税",
  "not the live Store's settings yet": "还不是当前门店的设置",
  "not yet acknowledged": "尚未确认",
  "number unavailable": "单号不可用",
  of: "/",
  off: "关闭",
  on: "开启",
  "only {available} of {name} can be used and one needs {required}":
    "{name}只有 {available} 可用，而一份需要 {required}",
  or: "或",
  order: "订单",
  "order or table “{search}”": '单号或桌台"{search}"',
  "order {value}": "{value} 号单",
  payments: "笔付款",
  "phone or message alerts": "电话或消息提醒",
  "photo changed": "照片已更改",
  "photos changed": "照片已更改",
  pickup: "取餐",
  "dine-in": "堂食",
  "price approval": "价格审批",
  published: "发布",
  "queue:{revision}": "queue:{revision}",
  "ready in {minutes}": "预计 {minutes}做好",
  "receipt layout": "收据版式",
  "recipe review": "配方审核",
  "reference unavailable": "参考号不可用",
  "reference:{stationReference}": "reference:{stationReference}",
  refund: "笔退款",
  refunds: "笔退款",
  "refunds nothing more: what was paid has already been refunded": "不再退款：已付的款项已经退回",
  "refunds nothing: no money was taken": "不退款：没有收过钱",
  "refunds nothing: no payment has finished": "不退款：还没有完成的付款",
  "refunds nothing more: no payment has finished for the unpaid rounds, and what was paid has already been refunded":
    "不再退款：未付的轮次还没有完成的付款，已付的款项已经退回",
  "refunds nothing more: the unpaid rounds took no money, and what was paid has already been refunded":
    "不再退款：未付的轮次没有收过钱，已付的款项已经退回",
  "refunds {online} to the guest online{value}{value2}": "在线向顾客退款 {online}{value}{value2}",
  rejected: "已拒绝",
  "rename-{classificationReference}": "rename-{classificationReference}",
  "required receipt fields": "收据必备字段",
  round: "轮次",
  "round {sequence} at table {tableLabel}": "桌台 {tableLabel} 第 {sequence} 轮",
  "same as the live Store": "与当前门店相同",
  "sent {submittedAt}{value}": "发送于 {submittedAt}{value}",
  "service modes": "服务方式",
  "short by {shortQuantity}": "缺 {shortQuantity}",
  since: "自",
  start: "开始",
  station: "工位",
  "step 8: Use the live Store’s settings": "第 8 步：使用当前门店的设置",
  "step {n}, {name}": "第 {n} 步，{name}",
  "still open, holding stock": "仍未关闭，占用库存",
  "table {tableLabel}": "桌台 {tableLabel}",
  "table {value}": "桌台 {value}",
  "tax classification chosen": "已选择税类",
  "the brand owner": "品牌所有者",
  "the configuration ends": "配置结束",
  "the first pickups listed": "前面列出的取餐",
  "the first tables listed": "前面列出的桌台",
  "the most recent orders": "最近的订单",
  "the page": "本页",
  "the payment provider's figure could not be read": "无法读取支付方的数据",
  "the person who made it": "提出更改的人",
  "the same": "相同",
  "the {value} of this option change": "此选项更改的{value}",
  "the {value} of this version": "此版本的{value}",
  them: "它们",
  "these codes stop": "这些码将失效",
  "these opening hours": "这些营业时间",
  "these prices": "这些价格",
  "these {length} rounds": "这 {length} 轮",
  "this Store configuration": "此门店配置",
  "this Store only": "仅限本门店",
  "this allergen list": "这份过敏原清单",
  "this business day": "这个营业日",
  "this code stops": "这个码将失效",
  "this menu version": "此菜单版本",
  "this receipt template": "此收据模板",
  "this round": "这一轮",
  unknown: "未知",
  "unknown — {undeclared} ingredient(s) not declared": "未知 — {undeclared} 种配料未申报",
  until: "至",
  "up to {maximum}": "最多 {maximum}",
  waiting: "等待中",
  "workspace-nav-{copy}-{group}": "workspace-nav-{copy}-{group}",
  "yet: it has no table QR code, so guests can't join.": "：它没有桌台二维码，顾客无法加入。",
  "yet: it has no table QR code.": "：它没有桌台二维码。",
  you: "你",
  "{Healed} healed": "已自愈 {Healed}",
  "{Matched} matched": "已匹配 {Matched}",
  "{Unavailable} provider unavailable": "支付方不可用 {Unavailable}",
  "{Unresolved} unresolved": "未解决 {Unresolved}",
  "{accepted} accepted": "已接单 {accepted}",
  "{action} Current configuration refreshed.": "{action} 已刷新当前配置。",
  "{activeSizes} of {sizes}": "{sizes} 中有 {activeSizes}",
  "{alreadyServed} {value} already marked served by someone else.":
    "{alreadyServed} {value}已由他人标记上桌。",
  "{already} was already refunded. Refund the remaining {refundMinor} on the card machine.":
    "已退款 {already}。请在刷卡机上退回剩余的 {refundMinor}。",
  "{already} was already refunded. The customer is refunded the remaining {refundMinor}.":
    "已退款 {already}。顾客会获得剩余 {refundMinor} 的退款。",
  "{area} area": "{area}区",
  "{attentionCount} need{value} attention": "{attentionCount} 项需要处理",
  "{awaitingCount} orders are waiting to be accepted.": "有 {awaitingCount} 笔订单等待接单。",
  "{base} · paid {waited}": "{base} · {waited}已付",
  "{base} · {urgentRounds} paid {paidRoundUrgentMinutes}+ min ago, the oldest {waited}":
    "{base} · {urgentRounds} 轮已付款超过 {paidRoundUrgentMinutes} 分钟，最早的{waited}已付",
  "{orders} waiting to be accepted": "{orders} 单待接",
  "{count} pickups": "{count} 单自取",
  "{count} to accept": "{count} 单待接",
  "{total} ({parts})": "{total}（{parts}）",
  "{blocked} {value} attention before this can be sent for approval or published.":
    "{blocked} {value}需要处理，之后才能提交审批或发布。",
  "{brandLabel} · {storeLabel} · Business Date {businessDate} · {timezone}":
    "{brandLabel} · {storeLabel} · 营业日 {businessDate} · {timezone}",
  "{businessDayStartLocalTime} local": "当地时间 {businessDayStartLocalTime}",
  "{cancelled} cancelled": "已取消 {cancelled}",
  "{capitalized} has nothing left to make: its items were cancelled.":
    "{capitalized}没有需要制作的了：其商品已取消。",
  "{changed} could not be served because {value} changed (cancelled, partly served or the table moved). Check {value2} and try again.":
    "{changed} 未能上桌，因为{value}已变更（已取消、部分上桌或换了桌台）。请检查{value2}后重试。",
  "{chargeType} order types": "{chargeType}的订单类型",
  "{chargeType} tax classification": "{chargeType}的税类",
  "{choices} · {value} · since": "{choices} · {value} · 自",
  "{collectedMinor} taken − {refundsMinor} refunded": "实收 {collectedMinor} − 已退 {refundsMinor}",
  "{completedQuantity} of {requiredQuantity} done":
    "已完成 {completedQuantity} / {requiredQuantity}",
  "{completenessStatus} · data as of {value} · generated {generatedAt}":
    "{completenessStatus} · 数据截至 {value} · 生成于 {generatedAt}",
  "{configurationSource} · effective {effectiveFrom}{value}":
    "{configurationSource} · 生效于 {effectiveFrom}{value}",
  "{count} items": "{count} 项",
  "{count} items are waiting for payment or for the kitchen to accept them. Ask the guest to finish paying on their phone, or cancel the unpaid round below (if the guests left) or on the Orders page.":
    "{count} 项在等待付款或等待厨房接单。请顾客在手机上完成付款，或在下方（如果顾客已离开）或在订单页取消未付款的轮次。",
  "{count} items haven't been served yet. Mark them served or cancel them on the Orders page.":
    "{count} 项尚未上桌。在上面点“已上”，或到订单页取消。",
  "{count} item{value}": "{count} 项",
  "{count} online refunds are still waiting for the card company to confirm and are not counted yet.":
    "{count} 笔线上退款仍在等待发卡公司确认，尚未计入。",
  "{count} orders": "{count} 笔订单",
  "{count} payment{value}": "{count} 笔付款",
  "{count} payment{value} · tips {tipMinor}": "{count} 笔付款 · 小费 {tipMinor}",
  "{count} refund{value}": "{count} 笔退款",
  "{count} refund{value} · {amountMinor} approved by the owner without a second person (sole operator) this business day. Review them against the orders.":
    "本营业日有 {count} 笔退款 · {amountMinor} 由店主在没有第二人的情况下批准（独立经营者）。请对照订单核查。",
  "{count} rounds": "{count} 轮",
  "{count} rounds entered by staff weren't paid by {at} and are being cancelled; they won't go to the kitchen. If the card machine was charged, refund it on the machine.":
    "员工录入的 {count} 轮未在 {at} 前付款，正在取消；不会发送到厨房。如果刷卡机已收款，请在刷卡机上退款。",
  "{count} rounds entered by staff still wait for card-machine payment. Record the payment on the Orders page, or cancel the rounds there.":
    "员工录入的 {count} 轮仍在等待刷卡机付款。请在订单页记录付款，或在那里取消这些轮次。",
  "{count} tickets from earlier days have number or table “{search}”":
    '有 {count} 张较早营业日的票据的单号或桌台为"{search}"',
  "{days} days": "{days} 天",
  "{days} day{value}": "{days} 天",
  "{decision} by {reviewerLabel} on": "{reviewerLabel}于以下时间{decision}",
  "{descriptionLeft} characters left": "还剩 {descriptionLeft} 个字符",
  "{failed} could not be served right now. {value} still ready; try again.":
    "{failed} 暂时无法上桌。{value}仍为可上桌状态，请重试。",
  "{freeCount} available": "{freeCount} 张空闲",
  "{freshness} · as of {asOfUtc}": "{freshness} · 截至 {asOfUtc}",
  "{from} → {to} (same amount)": "{from} → {to}（相同数量）",
  "{hours} h {rest} min": "{hours} 小时 {rest} 分钟",
  "{id}-alt": "{id}-alt",
  "{id}-alt-error": "{id}-alt-error",
  "{id}-alt-help": "{id}-alt-help",
  "{id}-description": "{id}-description",
  "{id}-description-count": "{id}-description-count",
  "{id}-description-error": "{id}-description-error",
  "{id}-description-help": "{id}-description-help",
  "{id}-photo": "{id}-photo",
  "{id}-photo-error": "{id}-photo-error",
  "{id}-photo-help": "{id}-photo-help",
  "{ingredient} in {where} has no current allergen declaration. Record or renew it under Allergens, then submit again.":
    '{where}中的{ingredient}没有有效的过敏原申报。请在"过敏原"中记录或续期，然后重新提交。',
  "{itemCount} items": "{itemCount} 项",
  "{itemReference} ({locationReference}): used {wastedQuantity} {unitCode}, taken off stock {recordedQuantity} {unitCode2}, not in stock {missingQuantity} {unitCode3}":
    "{itemReference}（{locationReference}）：用掉 {wastedQuantity} {unitCode}，从库存扣除 {recordedQuantity} {unitCode2}，库存中没有 {missingQuantity} {unitCode3}",
  "{item} is back in stock.": "{item}已恢复库存。",
  "{item} is no longer offered at this Store.": "{item}在本店已不再提供。",
  "{item} is now offered at this Store.": "{item}现在在本店提供。",
  "{item} is sold out for today.": "{item}今天已售罄。",
  "{item} is sold out until you bring it back.": "{item}已售罄，直到你恢复供应。",
  "{item} with {option}": "{item}加{option}",
  "{item}: the option {value} has no published recipe change. Set, review and publish it under Option recipes, then submit again.":
    '{item}：选项{value}没有已发布的配方更改。请在"选项配方"中设置、审核并发布，然后重新提交。',
  "{jurisdictionCode} list approved": "{jurisdictionCode} 清单已批准",
  "{jurisdictionCode} list of {length} allergens.":
    "{jurisdictionCode} 清单，共 {length} 种过敏原。",
  "{jurisdictionCode} list of {length} allergens, recorded by you":
    "由你记录的 {jurisdictionCode} 清单，共 {length} 种过敏原",
  "{kind} configuration": "{kind}配置",
  "{kind}: {value} by {reviewerLabel} on": "{kind}：{value}，由{reviewerLabel}于",
  "{label} in round {sequence}": "第 {sequence} 轮的{label}",
  "{label} is now the Brand default.": "{label}现在是品牌默认税类。",
  "{label} is removed. No one was signed in on it with a PIN.":
    "{label}已移除。没有人用 PIN 在上面登录。",
  "{label} is removed. {signedOut} {value} signed out.":
    "{label}已移除。{signedOut} {value}已退出登录。",
  "{label} was already removed. The list is refreshed.": "{label}已被移除。列表已刷新。",
  "{label}: set it in {where}": "{label}：请在{where}中设置",
  "{label}: the payment provider has {value} {value2} than the store":
    "{label}：支付方比门店{value} {value2}",
  "{label}: the payment provider's figure could not be read": "{label}：无法读取支付方的数据",
  "{language} name": "{language}名称",
  "{language} name (optional)": "{language}名称（可选）",
  "{length} active items": "{length} 项进行中",
  "{length} online orders were paid while the store was offline. ":
    "门店离线期间有 {length} 笔线上订单已付款。",
  "{length} online payments were started by guests but not finished":
    "有 {length} 笔线上付款由顾客发起但未完成",
  "{length} open remakes": "{length} 项未完成重做",
  "{length} opening period{value}": "{length} 个营业时段",
  "{length} option{value} on products have no published price and cannot be ordered yet.":
    "商品上有 {length} 个选项没有已发布的价格，暂时不能点。",
  "{length} orders for “{search}” are not accepted yet — accept them on Orders.":
    '"{search}"的 {length} 笔订单尚未接单 — 请在订单页接单。',
  "{length} payment{value} to look at": "{length} 笔付款需要查看",
  "{length} product{value} cannot be priced for every order type. Menus offering them are not submitted for review until fixed on the product page.":
    "{length} 件商品无法为每种订单类型定价。在商品页修正之前，提供它们的菜单不会提交审核。",
  "{length} records on this page": "本页 {length} 条记录",
  "{length} settings": "{length} 项设置",
  "{length} table{value}": "{length} 张桌台",
  "{length} tickets": "{length} 张票据",
  "{length} work {value}": "{length} 项工作",
  "{line}: {value} to hand over": "{line}：交付 {value}",
  "{locale} receipt template, draft {draftRevision}, as checked when it was sent for approval.":
    "{locale} 收据模板，草稿 {draftRevision}，以提交审批时的核对结果为准。",
  "{locale} · Published {publishedAt}": "{locale} · 已发布 {publishedAt}",
  "{locale} · draft {revision}": "{locale} · 草稿 {revision}",
  "{locale} · published version {versionNumber}": "{locale} · 已发布版本 {versionNumber}",
  "{memberCount} active assignments · {length} permissions":
    "{memberCount} 个有效分配 · {length} 项权限",
  "{minutes} min": "{minutes} 分钟",
  "{minutes} min ago": "{minutes} 分钟前",
  "{minutes} min left to charge · released at {at} if unpaid":
    "还剩 {minutes} 分钟收款 · 未付款将于 {at} 释放",
  "{minutes} min left: record the payment by {at} or the order is released and its items go back to stock.":
    "还剩 {minutes} 分钟：请在 {at} 前记录付款，否则订单会被释放，商品退回库存。",
  "{minutes} min left: record the payment by {at} or this round is cancelled and its items go back to stock.":
    "还剩 {minutes} 分钟：请在 {at} 前记录付款，否则这一轮会被取消，商品退回库存。",
  "{minutes} minutes": "{minutes} 分钟",
  "{missing} of {length} active ingredients need a declaration.":
    "{length} 种在用配料中有 {missing} 种需要申报。",
  "{names} wasn't paid by {at} and is being cancelled; it won't go to the kitchen and nobody is charged.":
    "{names}未在 {at} 前付款，正在取消；不会发送到厨房，也不会向任何人收费。",
  "{names} weren't paid by {at} and are being cancelled; they won't go to the kitchen and nobody is charged.":
    "{names}未在 {at} 前付款，正在取消；不会发送到厨房，也不会向任何人收费。",
  "{name} ({code}) — {value} review{value2}.{value3}":
    "{name}（{code}）— {value}审核{value2}。{value3}",
  "{name} can't be sold right now (sold out or off the menu). Remove it and send again. Nothing was sent or charged.":
    "{name}目前不能售卖（售罄或已下架）。请移除后重新发送。未发送任何内容，也未收费。",
  "{name} has no PIN to reset. The list is refreshed.": "{name}没有可重置的 PIN。列表已刷新。",
  "{name} hours & service": "{name}营业时间与服务",
  "{name} is no longer on this store's staff. The list is refreshed.":
    "{name}已不是本店员工。列表已刷新。",
  "{name} setup": "{name}设置",
  "{name} · {length} section{value}, {value2} items. Once approved it can be published to customers.":
    "{name} · {length} 个分区，{value2} 项商品。批准后可以发布给顾客。",
  "{name}'s PIN is reset. They sign in with their account and set a new one.":
    "{name}的 PIN 已重置。对方需用账号登录并设置新的 PIN。",
  // Batch 73 (v15 b72 live): a round paid in cash at the table goes back from the drawer.
  "Closing out {rounds} leaves {machine} to refund on the card machine and {cash} to give back in cash from the drawer.":
    "结束{rounds}后，还需在刷卡机上退款 {machine}，并从钱箱退还现金 {cash}。",
  "Closing out {rounds} leaves {cash} to give back in cash from the drawer.":
    "结束{rounds}后，还需从钱箱退还现金 {cash}。",
  "{name}: paid {value} in cash but never sent to the kitchen. It will be cancelled; then give {value} back in cash from the drawer and record that on the Orders page.":
    "{name}：已付现金 {value}，但从未发送到厨房。它将被取消；之后请从钱箱退还现金 {value}，并在订单页记录。",
  "{name}: {openItemCount} not marked started in the kitchen. It will be cancelled; then give back {value} in cash from the drawer and record that on the Orders page.":
    "{name}：{openItemCount}厨房还没标记开始。它将被取消；之后请从钱箱退还现金 {value}，并在订单页记录。",
  "{name}: {openItemCount} already being made or paid in cash at the table. Serve them, or mark them served on the Orders page.":
    "{name}：{openItemCount}已在制作或已在桌边付现金。请上桌，或在订单页标记为已上桌。",
  "{name}: {value} being made or paid in cash at the table and {readyItemCount} ready to serve. Serve them, or mark them served on the Orders page.":
    "{name}：{value}在制作或已在桌边付现金，{readyItemCount} 项可上桌。请上桌，或在订单页标记为已上桌。",
  "{name}: cancelled. Give back {value} in cash from the drawer and record it on the Orders page.":
    "{name}：已取消。请从钱箱退还现金 {value}，并在订单页记录。",
  "{name}: cancelled. Refund {value} on the card machine and record it on the Orders page.":
    "{name}：已取消。请在刷卡机上退款 {value}，并在订单页记录。",
  "{name}: cancelled. The guest's online refund is still being made; check again in a few minutes.":
    "{name}：已取消。顾客的在线退款仍在处理中；请几分钟后再查看。",
  "{name}: never sent to the kitchen and already refunded in full. It will be closed; nothing more is refunded.":
    "{name}：从未发送到厨房，且已全额退款。它将被关闭；不会再退款。",
  "{name}: not paid, no money was taken. It is being cancelled automatically now; check again in a minute.":
    "{name}：未付款，没有收取任何费用。正在自动取消；请一分钟后再查看。",
  "{name}: paid {value} on the card machine but never sent to the kitchen. It will be cancelled; then refund it on the card machine and record that on the Orders page.":
    "{name}：已用刷卡机付款 {value}，但从未发送到厨房。它将被取消；之后请在刷卡机上退款，并在订单页记录。",
  "{name}: paid {value} online but never sent to the kitchen. It will be cancelled and the guest refunded.":
    "{name}：已在线付款 {value}，但从未发送到厨房。它将被取消，并向顾客退款。",
  "{name}: the guest started paying online but hasn't finished. It will be cancelled now and their unfinished payment stopped, so they can't be charged for it. If it was in fact paid, it stays open and shows here again.":
    "{name}：顾客开始在线付款但尚未完成。现在会取消它并停止未完成的付款，顾客不会因此被扣款。如果实际已付款，它会保持未关闭并再次显示在这里。",
  "{name}: {before} becomes {after}": "{name}：{before}变为{after}",
  "{name}: {length} not marked started will be cancelled and ":
    "{name}：{length} 项厨房还没标记开始的将被取消，并",
  "{name}: {openItemCount} already being made or paid on the card machine. Serve them, or mark them served on the Orders page.":
    "{name}：{openItemCount}已在制作或已用刷卡机付款。请上桌，或在订单页标记为已上桌。",
  "{name}: {openItemCount} not marked started in the kitchen, already refunded in full. It will be cancelled; nothing is left to refund.":
    "{name}：{openItemCount}厨房还没标记开始，已全额退款。它将被取消；没有剩余可退金额。",
  "{name}: {openItemCount} not marked started in the kitchen. It will be cancelled and {value} refunded to the guest.":
    "{name}：{openItemCount}厨房还没标记开始。它将被取消，并向顾客退款 {value}。",
  "{name}: {openItemCount} not marked started in the kitchen. It will be cancelled; then refund {value} on the card machine and record that on the Orders page.":
    "{name}：{openItemCount}厨房还没标记开始。它将被取消；之后请在刷卡机上退款 {value}，并在订单页记录。",
  "{name}: {openItemCount}. Serve them, or mark them served on the Orders page.":
    "{name}：{openItemCount}。请上桌，或在订单页标记为已上桌。",
  "{name}: {value} being made or paid on the card machine and {readyItemCount} ready to serve. Serve them, or mark them served on the Orders page.":
    "{name}：{value}在制作或已用刷卡机付款，{readyItemCount} 项可上桌。请上桌，或在订单页标记为已上桌。",
  "{notAccepted} not accepted": "未接单 {notAccepted}",
  "{n} left": "还剩 {n}",
  "{n} open orders": "{n} 笔未完成订单",
  "{n}nd": "第 {n}",
  "{n}rd": "第 {n}",
  "{n}st": "第 {n}",
  "{n}th": "第 {n}",
  "{offered} item{value} now offered at this Store. Customers here see {value2} on the published menu.":
    "本门店现已提供 {offered} 项商品。这里的顾客会在已发布的菜单上看到{value2}。",
  "{offered} of {length} items were offered. ": "{length} 项商品中有 {offered} 项已提供。",
  "{onHand} in stock": "库存 {onHand}",
  "{onHand} of {name} is in stock, but {reserved} is set aside for {openOrderCount} and one needs {required}":
    "{name}库存有 {onHand}，但 {reserved} 已为 {openOrderCount}预留，而一份需要 {required}",
  "{orders}{value}. Older orders are on the next page.": "{orders}{value}。较早的订单在下一页。",
  "{overdue} overdue": "逾期 {overdue}",
  "{partlyRefund} refunded": "已退款 {partlyRefund}",
  "{paymentCount} checked in {runCount} · last {completedAt} · {outcomes}":
    "已核对 {paymentCount}（共 {runCount}） · 最近 {completedAt} · {outcomes}",
  "{pinLength} of {value} digits entered": "已输入 {pinLength} / {value} 位",
  "{productName} · {setName} · {optionName}: the {value} review is still needed.":
    "{productName} · {setName} · {optionName}：仍需要{value}审核。",
  "{ready} ready to serve": "{ready} 项可上桌",
  "{recordedAfterOutageCount} payments were recorded after an outage from paper orders; they count on the day they were paid.":
    "{recordedAfterOutageCount} 笔付款是停电/断网后根据纸质订单补录的；计入实际付款当天。",
  "{remakeQuantity} items": "{remakeQuantity} 项",
  "{remaking} waiting on a remake": "{remaking} 项等待重做",
  "{rounds} awaiting acceptance in {orders}": "{orders}中有 {rounds} 等待接单",
  "{rounds} entered by staff wasn't paid by {at} and is being cancelled; it won't go to the kitchen. If the card machine was charged, refund it on the machine.":
    "员工录入的{rounds}未在 {at} 前付款，正在取消；不会发送到厨房。如果刷卡机已收款，请在刷卡机上退款。",
  "{seatedCount} seated": "{seatedCount} 张有客",
  "{served} of {ordered} items served.": "已上 {served}/{ordered} 项。",
  "{served} served.": "已上桌 {served}。",
  "{setName} · {optionName} on {productName}": "{productName}上的{setName} · {optionName}",
  "{shown} of {total} orders match.": "{total} 笔订单中有 {shown} 笔符合。",
  "{shown} of {total} {value}orders on this page match. Other pages are not searched.":
    "本页 {total} 笔{value}订单中有 {shown} 笔符合。不搜索其他页。",
  "{size} lines": "{size} 行",
  "{sourceType} · Display-safe reference unavailable": "{sourceType} · 可显示的参考号不可用",
  "{stableCode}: {length} price{value}{value2}, fixed for good once published.":
    "{stableCode}：{length} 个价格{value2}，发布后永久固定。",
  "{started} already being made": "{started} 项已在制作",
  "{startsAt} to {endsAt} (store time). A sale counts on the business day it was paid and a refund on the day the money went back, the same as the day-end settlement. Orders cancelled before payment are not sales. Net sales after refunds takes off every refund, partial ones included. Comps, discounts and points are shown before tax.":
    "{startsAt} 至 {endsAt}（门店时间）。销售计入付款的营业日，退款计入退款当天，与日结相同。付款前取消的订单不算销售。退款后净销售扣除所有退款（含部分退款）。免单、折扣和积分抵扣按税前金额显示。",
  "{state} · submitted draft {draftRevision}. {value}":
    "{state} · 已提交草稿 {draftRevision}。{value}",
  "{status} · as of {value}": "{status} · 截至 {value}",
  "{store} · Dine-in · added to the table's order · paid on the store's card machine":
    "{store} · 堂食 · 加到该桌的订单 · 在门店刷卡机付款",
  "{store} · Dine-in · added to the table's bill · the table pays at the end":
    "{store} · 堂食 · 记入本桌账单 · 最后一起结账",
  "{subject} has a new round that is not accepted yet — accept it on Orders.":
    "{subject}有新的一轮尚未接单 — 请在订单页接单。",
  "{subject} is not accepted yet — accept it on Orders.": "{subject}尚未接单 — 请在订单页接单。",
  "{text} The table's rounds and payments are on the Orders page.":
    "{text}该桌的各轮次和付款在订单页。",
  "{times} ({services}; last orders {orderCutoffSeconds} min before closing; preparation {leadTimeSeconds} min)":
    "{times}（{services}；打烊前 {orderCutoffSeconds} 分钟最后点单；制作 {leadTimeSeconds} 分钟）",
  "{time}{suffix} today": "今天 {time}{suffix}",
  "{time}{suffix} tomorrow": "明天 {time}{suffix}",
  "{toClose} served — close when the guests have left": "{toClose}已上完菜，顾客离开后关台",
  "{total} (the oldest).": "{total}（最早的）。",
  "{value} (the guest left or is still paying). Nothing was charged, so there is nothing to do.":
    "{value}（顾客已离开或仍在付款）。没有扣款，因此无需处理。",
  "{value} Ask for the order number and check it with the name or the last four digits of the phone on the order before handing over.":
    "{value}询问单号，并与订单上的名字或手机号后四位核对后再交付。",
  "{value} Check the order number and ask the customer what they ordered. If you are not sure, ask a manager before handing it over.":
    "{value}核对单号并询问顾客点了什么。如果不确定，请先问店长再交付。",
  "{value} Checked": "{value} 已核对",
  "{value} Current configuration refreshed.": "{value} 已刷新当前配置。",
  "{value} Tablets already set up keep working.": "{value}已设置的平板仍可继续使用。",
  "{value} being made and {ready} ready to serve": "{value}在制作，{ready} 项可上桌",
  "{value} can't take an order now (marked unavailable, or it is checking out or being closed). Check the table on the Tables page.":
    "{value}目前不能点单（被标记为不可用，或正在结账、关台）。请在桌台页查看这张桌台。",
  "{value} h {value2} min": "{value} 小时 {value2} 分钟",
  "{value} has no table QR code, so orders can't be taken for it yet. Nothing was sent or charged. {value2}":
    "{value}没有桌台二维码，因此暂时不能为它点单。未发送任何内容，也未收费。{value2}",
  "{value} is before the store started using this system, so there is nothing to settle. The store's records begin on {firstBusinessDate}.":
    "{value} 早于门店开始使用本系统，因此无需结算。门店记录从 {firstBusinessDate} 开始。",
  "{value} is chosen by default": "默认选择{value}",
  "{value} matching orders on this page": "本页有 {value} 笔符合的订单",
  "{value} review:": "{value}审核：",
  "{value} {value2} at the payment provider": "支付方处 {value} {value2}",
  "{value} {value2}: everything left of the payment, including any tip left.":
    "{value} {value2}：付款剩余的全部金额，包括剩余小费。",
  "{value} · Brand": "{value} · 品牌",
  "{value} · Ordered {orderedQuantity} · Served {deliveredQuantity} · Remaining {remainingQuantity}":
    "{value} · 已点 {orderedQuantity} · 已上桌 {deliveredQuantity} · 剩余 {remainingQuantity}",
  "{value} · Version {configurationVersion} · {lifecycle} ·":
    "{value} · 版本 {configurationVersion} · {lifecycle} ·",
  "{value} · requested by {requestedBy} at": "{value} · 由{requestedBy}申请于",
  "{value} · sent to {emailHint}": "{value} · 已发送至 {emailHint}",
  "{value} · since": "{value} · 自",
  "{value} · version {aggregateVersion} · updated": "{value} · 版本 {aggregateVersion} · 更新于",
  "{value} · version {aggregateVersion}{value2} · prices{value3} before tax, the same for pickup and dine-in":
    "{value} · 版本 {aggregateVersion}{value2} · 价格{value3}为税前价，自取和堂食相同",
  "{value} · version {versionNumber} · {value2} · prices in {value3}":
    "{value} · 版本 {versionNumber} · {value2} · 价格以 {value3} 计",
  "{value} — showing the last update from {time}. Actions are paused until the connection returns.":
    "{value} — 显示的是 {time} 的最近更新，网络恢复前操作暂停。",
  "{value} — until {value2}": "{value} — 至 {value2}",
  "{value}. Don't serve it until the kitchen marks the remake done; tell the guest it's being remade.":
    "{value}。厨房标记重做完成前不要上桌；请告诉顾客正在重做。",
  "{value}. Sub-recipes add their own.": "{value}。子配方会添加自己的过敏原。",
  // Batch 47/48: who withdrew or declined the latest hours change and when, as whole sentences.
  "You withdrew your change on {time}.": "你已于 {time} 撤回你的更改。",
  "The person who made the latest change withdrew it on {time}.":
    "提出最近更改的人已于 {time} 撤回。",
  "You declined the latest change on {time}.": "你已于 {time} 拒绝最近的更改。",
  "Someone with approval access declined the latest change on {time}.":
    "有审批权限的人已于 {time} 拒绝最近的更改。",
  "Reason: {reason}.": "原因：{reason}。",
  // Batch 48: the latest change is described once; these say only what comes next.
  "Your change was withdrawn.": "你的更改已撤回。",
  "The change was declined.": "更改已被拒绝。",
  "You can approve or decline it.": "你可以批准或拒绝。",
  "Only an Owner can approve it.": "只有店主可以批准。",
  "Customers see the new hours once it is published.": "发布后顾客会看到新的营业时间。",
  "The next change starts from the published hours.": "下一项更改将基于已发布的营业时间。",
  "{value}: the card provider couldn't confirm the guest's payment (due by {payBy}), so it wasn't cancelled automatically. Ask the guest whether their card was charged. If it wasn't, cancel the round; a charge that still comes through is refunded automatically.":
    "{value}：发卡方无法确认顾客的付款（截止 {payBy}），因此没有自动取消。请问顾客卡上是否已扣款。如未扣款，请取消这一轮；之后仍到账的扣款会自动退回。",
  "{value}: {value2} working on {value3}. Replace and print {value4} before then.":
    "{value}：{value2}有效至 {value3}。请在此之前更换并打印{value4}。",
  "{value}They were not refunded automatically. Accept each one (also if you already made it from a paper ticket), or refund it. Once the store is back online you have 15 minutes; after that an order you have not accepted is refunded automatically.":
    "{value}这些订单没有自动退款。请逐一接单（即使已按纸质小票做好），或退款。门店恢复联网后有 15 分钟处理；超时仍未接单的订单会自动退款。",
  "{value}This day is checked again automatically when new records arrive. If it still differs, note what you found on the difference in":
    "{value}有新记录到达时会自动重新核对这一天。如果仍有差异，请在以下位置记录你在差异上的发现：",
  "{value}’s change (version {configurationVersion}, {value2}) is still open. It is shown below. A new change cannot be saved until it is {value3}, or declined. {view}":
    "{value}的更改（版本 {configurationVersion}，{value2}）仍未完成，显示在下方。在它被{value3}或拒绝之前，不能保存新的更改。{view}",
  "{waitingCount} orders waiting": "{waitingCount} 笔订单等待中",
  "{who} can no longer request refunds at this store. Ask a store manager to request it again.":
    "{who}已不能在本店申请退款。请店长重新申请。",
  "{who} must confirm it is them again (their verification is older than 15 minutes). Ask them to verify, then approve.":
    "{who}需要再次确认身份（其验证已超过 15 分钟）。请对方验证后再批准。",
  "{who}'s verification": "{who}的验证",
  "{yourPart} and you are the only person who holds {permissionName} (sole operator), so you may approve it yourself. Check it first:":
    "{yourPart}，而你是唯一持有{permissionName}的人（独立经营者），因此可以自行批准。请先核对：",
  "{yourPart}, so someone else who holds {permissionName} must approve it.{value}If you run this business on your own, the brand owner can turn on Sole operator in Store setup.":
    '{yourPart}，因此需要由另一位持有{permissionName}的人批准。{value}如果你独自经营，品牌所有者可以在门店设置中开启"独立经营者"。',
  "· High risk": "· 高风险",
  "· Note: {note}": "· 备注：{note}",
  "· awaiting approval by another manager": "· 等待另一位店长批准",
  "· counted by": "· 清点人",
  "· expires": "· 到期",
  "· last published": "· 最近发布",
  "· standard cost $": "· 标准成本 $",
  "· the payment provider has not confirmed it yet": "· 支付方尚未确认",
  "· version {version}": "· 版本 {version}",
  "· waiting {waited}": "· 已等待 {waited}",
  "· written by": "· 编写者",
  "· yield": "· 产出",
  "· {value} · accepted value ${value2}": "· {value} · 验收值 ${value2}",
  "· {value} · {value2} · version {version}": "· {value} · {value2} · 版本 {version}",
  "“Use the live Store’s settings” also replaces the opening hours in this setup with the live Store’s.":
    '"使用当前门店的设置"也会用当前门店的营业时间替换此设置中的营业时间。',
  // Figma v1 (2026-10-25): Home's "Needs attention now".
  "To accept": "待接单",
  "{refunded} refunded": "已退 {refunded}",
  "Earlier orders not finished": "较早营业日未完成的订单",
  "From an earlier day · not finished": "较早营业日 · 未完成",
  "Make it if the guest comes back; otherwise cancel it and refund them":
    "顾客回来就做好交付；否则取消并退款",
  "Made on an earlier day and never handed over. Hand it over if the guest comes back; otherwise a manager marks it not collected on Pickup.":
    "这单在较早营业日做好了，但一直没有交付。顾客回来就交给他们；否则由店长在自取页标记为未取餐。",
  "Order {orderNumber} from an earlier day isn't finished.":
    "较早营业日的 {orderNumber} 号单还没有完成。",
  "{count} orders from earlier days aren't finished": "{count} 张较早营业日的订单还没有完成",
  "Still open from an earlier day and never finished. Contact the guest if you can. Make it and hand it over if they come back; otherwise cancel it and they are refunded.":
    "这单来自较早营业日，一直没有做完。能联系上顾客就先联系。顾客回来就做好交付；否则取消，顾客会收到退款。",
  "Exceptions overdue": "异常已超时",
  "To approve": "待审批",
  "To check": "待核对",
  "Tables to close": "待关闭的桌台",
  "To close": "待关闭",
  "Go to Tables": "前往桌台",
  "Needs attention now": "现在需要处理",
  "Nothing needs attention right now.": "目前没有需要处理的事项。",
  "{tables} asking for staff": "{tables}在呼叫店员",
  "A guest asked a staff member to come to the table.": "有顾客请店员到桌边。",
  "Orders waiting to be accepted": "等待接单的订单",
  // Figma v1: Orders status filters.
  "Show orders": "显示订单",
  // Owner 2026-10-25: Approvals.
  "Waiting {count} min": "已等待 {count} 分钟",
  "Waiting {count} h": "已等待 {count} 小时",
  "Waiting {count} days": "已等待 {count} 天",
  "Refund {amountMinor}": "退款 {amountMinor}",
  "Paid with": "付款方式",
  "Online card": "线上刷卡",
  "Still refundable": "仍可退",
  "Items on the order": "订单商品",
  "{who} has confirmed it is them; approve before {time}.": "{who}已确认身份，请在 {time} 前批准。",
  "{who} needs to confirm it is them again (authenticator code on their own screen) before you can approve.":
    "{who}需要先在自己的屏幕上再次输入验证器代码确认身份，你才能批准。",
  "Withdraw…": "撤回…",
  "Decline…": "拒绝…",
  "Large or late refunds need a second person.": "大额或逾期的退款需要另一人批准。",
  "Why approval?": "为什么需要批准？",
  "Sole operator (approving your own refunds) is set in":
    "独立经营者（自己批准自己的退款）在此设置：",
  // Owner 2026-10-25: lists open on what needs work.
  "All days on this page": "本页所有日期",
  "Not resolved yet": "未解决",
  "Show discarded price books ({count})": "显示已丢弃的价目表（{count}）",
  // Owner 2026-10-25: one-line page intros; the detail behind "More about this".
  "More about this": "了解更多",
  "Shared by every Store of the Brand.": "品牌下所有门店共用。",
  "To change prices, start a new price book and publish it.": "要改价，请新建一个价目表并发布。",
  "Mark a size sold out when it runs out.": "某个规格卖完时，把它标为售罄。",
  "What customers can order at this Store right now.": "顾客此刻在本店可以点什么。",
  // Owner 2026-10-25: Item availability menus.
  "Mark sold out": "标为售罄",
  "More for {item}": "{item}的更多操作",
  More: "更多",
  // b63 (F33): Table QR codes keeps Rename, Turn off and Retire under More.
  "More for table {table}": "桌台 {table} 的更多操作",
  "Retire after the guests leave and the table is closed.": "客人离开、关台后才能停用。",
  // Orders v2 (Owner 2026-10-26).
  "Still holds its ingredients": "还占着食材",
  "Finished · ingredients still set aside": "已做完 · 食材仍被占着",
  "Not paid": "未付款",
  "Card machine": "刷卡机",
  // Batch 57 (v15 batch 56 live): one name, 较早营业日, for the earlier days' group on Orders.
  "Earlier days · not finished": "较早营业日 · 未完成",
  "No orders yet": "还没有订单",
  "New orders appear here on their own.": "新订单会自动出现在这里。",
  "1 order on this page": "本页 1 单",
  "{count} orders on this page": "本页 {count} 单",
  "1 order today": "今天 1 单",
  "{count} orders today": "今天 {count} 单",
  // Batch 56 (v15 batch 55 live): without the server's day count, the page's count says so.
  "{count} of today's orders on this page": "本页有今天的 {count} 单",
  "From an earlier day · waiting to be accepted": "较早营业日 · 待接单",
  "Sent on an earlier day and never accepted. Open it and decide what to do with it.":
    "这单在较早营业日下单，一直没接。打开它决定怎么处理。",
  " · {count} to accept": " · {count} 单待接",
  " · {count} from earlier days": " · 另有 {count} 单来自较早营业日",
  // Batch 57 (v15 batch 56 live): the order to accept is one of the earlier days', not today's.
  " · {count} from earlier days ({waiting} to accept)":
    " · 另有 {count} 单来自较早营业日（{waiting} 单待接）",
  "Needs attention": "需要处理",
  "Part {number} paid by": "第 {number} 份付款方式",
  // Batch 58 (v15 b57 live): parts paid said as on the guest's phone; a no-break space keeps 份
  // with its number.
  "{amount} to go · {paid} of {count} parts paid":
    "还差 {amount} · {count}\u00a0份付了 {paid}\u00a0份",
  "{amount} to go · paying by dish, {paid} paid": "还差 {amount} · 按菜付，已付 {paid} 笔",
  "A guest is choosing which of these dishes to pay, until {time}. Taking a dish out ends their choice: their phone asks them to choose again.":
    "有位客人正在选这些菜里要付哪几道，保留到 {time}。删掉一道菜会结束他的选择，他的手机会请他重新选。",
  "A guest chose which of these dishes to pay and hasn't paid. Their hold ran out at {time}. Taking a dish out ends their choice: their phone asks them to choose again.":
    "有位客人选了这些菜里要付哪几道，还没付。保留已在 {time} 到期。删掉一道菜会结束他的选择，他的手机会请他重新选。",
  "Phone {number} chose which of these dishes to pay and hasn't paid. Their hold ran out at {time}. Taking a dish out ends their choice: their phone asks them to choose again.":
    "手机 {number} 选了这些菜里要付哪几道，还没付。保留已在 {time} 到期。删掉一道菜会结束他的选择，他的手机会请他重新选。",
  "Phone {number} is choosing which of these dishes to pay, until {time}. Taking a dish out ends their choice: their phone asks them to choose again.":
    "手机 {number} 正在选这些菜里要付哪几道，保留到 {time}。删掉一道菜会结束他的选择，他的手机会请他重新选。",
  "Table {table}: {amount} cash received. Change {change}.":
    "{table} 号桌：已收现金 {amount}，找零 {change}。",
  "Table {table}: {amount} received on the card machine.": "{table} 号桌：刷卡机已收 {amount}。",
  "Exact {amount}": "正好 {amount}",
  "This table has one round, so it can't be split by rounds. Split it evenly instead.":
    "这桌只有一轮，不能按轮次分，可以用平均分。",
  "Checking the bill": "正在核对账单",
  "Checking out · bill not read": "正在结账 · 没读到账单",
  "open the table to see what is owed": "打开这张桌查看应付金额",
  "Store system is not responding": "门店系统没有响应",
  "Customer ordering page is not loading": "客人点单页打不开",
  "Staff screens are not loading": "员工页面打不开",
  "Background services are not being watched": "后台服务无人监控",
  "A background service needs a person": "有后台服务需要人工处理",
  "A clean-up task keeps failing": "有清理任务一直出错",
  "A background service restarted by itself": "有后台服务意外停止，已自动重启",
  "Some background jobs are not running": "部分后台任务没有在运行",
  "Some background jobs for this Store are not running: {work} may be late. Support has been told.":
    "本店部分后台任务没有在运行：{work}可能会延迟。已通知 BOP 支持。",
  "order updates and refunds": "订单更新和退款",
  "kitchen board updates": "厨房看板更新",
  "points and table exceptions": "积分和桌台异常",
  "some background work": "部分后台工作",
  "Keep serving.": "照常营业。",
  "Watch Orders for stuck orders; never take a second payment from a guest who says they paid.":
    "留意“订单”页里卡住的订单；客人说已付款的，不要再收一次。",
  "Check new orders in Orders and call them to the kitchen.":
    "在“订单”页查看新订单，并口头通知厨房。",
  "Before closing a table, check nothing is unpaid or unserved. Points arrive later.":
    "结束一桌前，先确认没有未付款或未上的菜。积分稍后到账。",
  "Payment checks and settlement catch up later.": "付款核对和日结稍后会自动补上。",
  "BOP support is restarting them.": "BOP 支持正在重启这些任务。",
  "BOP support: find out why the named jobs did not start or stopped (the Store's background work names the start failure), fix it and restart them. The Store keeps serving and checks by hand meanwhile.":
    "BOP 支持：查明列出的任务为什么没有启动或已停止（该店后台工作会写出启动失败的原因），修好后重启。在此期间门店照常营业，手工核对。",
  "Order or payment updates are stuck": "订单或付款更新卡住了",
  "Some order updates are being retried": "部分订单更新正在重试",
  "Orders from earlier days are still holding stock": "较早营业日的订单仍占用库存",
  "Receipts are not being issued": "收据没有开出",
  "Orders cannot be priced": "订单无法计价",
  "The store's order rules cannot be used": "门店的订单规则无法使用",
  "New orders cannot go through": "无法接收新订单",
  "Pickup orders cannot go through": "无法接收自取订单",
  "Table orders cannot go through": "无法接收堂食订单",
  "Paid orders may not reach the kitchen, and paid pickup orders may be refunded automatically":
    "已付款的订单可能到不了厨房，已付款的自取订单可能自动退款",
  "Paid pickup orders may not reach the kitchen and may be refunded automatically":
    "已付款的自取订单可能到不了厨房，也可能自动退款",
  "Paid table orders may not reach the kitchen": "已付款的堂食订单可能到不了厨房",
  "Paid further rounds may not reach the kitchen": "已付款的追加轮次可能到不了厨房",
  "Pickup cannot be turned on yet": "暂时不能开启自取",
  "Dine-in cannot be turned on yet": "暂时不能开启堂食",
  "Unpaid rounds are not being cancelled": "未付款的轮次取消不了",
  "Order rules check passes again: stay on paper until BOP support says it is fixed":
    "门店订单规则的检查又通过了：在 BOP 技术支持确认修好之前，请继续用纸质点单",
  "Unpaid rounds check passes again: keep the noted tables until BOP support says it is fixed":
    "未付款轮次的检查又通过了：在 BOP 技术支持确认修好之前，请先不要关闭记下的桌子",
  "Keep seating new parties at other tables, and close the noted tables once BOP support says it is fixed. This line goes when BOP support finishes the update that fixes it, or when today's business day ends.":
    "新来的客人继续安排到别的桌子；等 BOP 技术支持确认修好后，再关闭记下的桌子。BOP 技术支持完成修复更新后，或今天的营业日结束时，这一条会消失。",
  "Keep taking orders on paper and payment on the card machine, and do not resume ordering yet: the store's services can still use the old order rules until BOP support restarts them. This line goes when BOP support finishes the update that fixes it, or when today's business day ends.":
    "继续用纸质点单、用刷卡机收款，先不要恢复点单：在 BOP 技术支持重启之前，门店系统可能还在用旧的订单规则。BOP 技术支持完成修复更新后，或今天的营业日结束时，这一条会消失。",
  "Check passed {clearedAt}": "{clearedAt} 检查通过",
  "Wait for BOP support": "等 BOP 技术支持确认",
  "Payment differences need checking": "付款差异需要核对",
  "Day-end settlement has open problems": "日结还有未解决的问题",
  "Last night's backup failed": "昨晚备份失败",
  "No recent backup": "最近没有备份",
  "The newest backup could not be restored": "最新备份无法恢复",
  "Off-site backup copy failed": "异地备份失败",
  "Disk space is running low": "磁盘空间不足",
  "Some checks could not run": "部分检查没能运行",
  "Alert messages are not being delivered": "提醒消息没有送达",
  Reserved: "已预订",
  "Manage this table": "管理这张桌",
  "Closing the ticket does not refund or cancel the order.": "关闭票据不会退款或取消订单。",
  "If the guest paid and did not get their food, go to": "如果顾客已付款却没拿到餐，请到",
  "to cancel or refund {order} from {day}.": "页取消或退款：{day} 的 {order}。",
  "Open work": "未完成",
  "Show kitchen work": "显示厨房工作",
  // Batch 58: one name, 较早营业日, for earlier days on every staff screen.
  "· {count} more from earlier days": "· 另有 {count} 张来自较早营业日",
  "{orderLabel} · {day} · not finished": "{orderLabel} · {day} · 还没有做完",
  "Order {orderNumber} is from {date} and still holds its ingredients.":
    "{orderNumber} 号单是{date}的，还没做完，占着它的食材。",
  "an earlier day": "较早营业日",
  "It is finished, but its ingredients are still set aside. Release them from the order.":
    "订单已做完，但食材仍被占着。请在订单里释放食材。",
  "Make it and hand it over if the guest comes back; otherwise cancel it — the guest is refunded and the ingredients go back to stock.":
    "顾客来了就做好交给他；不来就取消订单，系统会退款并把食材放回库存。",
  "Show order {orderNumber}": "查看 {orderNumber} 号单",
  "Adding new staff opens when staff sign-in is switched on for your store. Until then, ask BOP support to add them.":
    "门店开通员工登录后，就能在这里添加新员工。在那之前，请联系 BOP 技术支持帮你添加。",
  "Updated {time}": "已更新 {time}",
  "Data may be out of date · last checked {time}": "数据可能已过时 · 最近检查 {time}",
  Filter: "筛选",
  "Close filters": "关闭筛选",
  Date: "日期",
  "All days": "所有日期",
  "Filters look only at the orders loaded on this page.": "只筛选本页已加载的订单。",
  "Show 1 order": "显示 1 单",
  "Show {count} orders": "显示 {count} 单",
  "Search order number": "搜索订单号",
  "Filters look only at the orders loaded on this page. Clear the filters, or look for older orders on the next page.":
    "只筛选本页已加载的订单。清除筛选，或去下一页找更早的订单。",
  "Open full page": "打开完整页面",
  "Close details": "关闭详情",
  "Handled by": "负责人",
  "No order": "无订单",
  "Not acknowledged": "未确认",
  "Show exceptions": "显示异常",
  "Filter exceptions on this page": "筛选本页异常",
  "Show 1 exception": "显示 1 条异常",
  "Show {count} exceptions": "显示 {count} 条异常",
  "Refunded, check needed": "已退款，待核对",
  "Check the refund": "核对退款",
  Handle: "处理",
  View: "查看",
  // Orders v3 (Owner 2026-10-26).
  "{month}/{day} · {orderNumber}": "{month}/{day} · {orderNumber}",
  "{quantity}× {name}": "{quantity}× {name}",
  "{name} ({option})": "{name}（{option}）",
  ", ": "、",
  " +{count} more": " +{count} 件",
  "Table {label}": "{label} 号桌",
  "If the guest doesn't come back, cancel it: they are refunded and the ingredients go back to stock.":
    "顾客不来就取消：会退款，食材放回库存。",
  "It is finished; release its ingredients below.": "已做完，请在下面释放占着的食材。",
  Record: "记录",
  "How do refunds work?": "怎么退款？",
  "Order {orderNumber} isn't finished and still holds its ingredients.":
    "{orderNumber} 号单还没做完，占着它的食材。",
  "Picked up / served": "已取餐/上桌",
  "Today's earlier orders are on the next page.": "今天更早的订单在下一页。",
  "Hand over to guest": "交给顾客",
  Charge: "收款",
  "Needs cleaning": "待清洁",
  "Cleaned · ready for guests": "已清洁，可以入座",
  "Start checkout first, so no more rounds are sent from this table.":
    "请先开始结账，这样这桌就不能再下单了。",
  "This table owes nothing.": "这桌没有要付的。",
  "The bill changed (a round is still being sent, or something was changed). It has been read again: check it and try again.":
    "账单有变化（有一轮还在送出，或有改动）。已重新读取，请核对后再试。",
  "The cash received is less than the cash total.": "收到的现金少于现金应付。",
  "This table has already paid.": "这桌已经付过了。",
  "Every dish must be served or cancelled first.": "每道菜都要先上齐或取消。",
  "This couldn't be done right now. Try again.": "现在无法完成，请再试一次。",
  Checkout: "结账",
  "This table pays once at the end. When the guests ask for the bill, start checkout: no more rounds can be sent from the table.":
    "这桌最后一起结账。客人要买单时开始结账，之后这桌不能再下单。",
  "Starting checkout…": "正在开始结账…",
  "Start checkout": "开始结账",
  "An Owner or Store Manager starts checkout.": "由店主或店长开始结账。",
  "Reading the bill…": "正在读取账单…",
  "Round {number}": "第 {number} 轮",
  "Total with tax": "含税合计",
  // b63 review (F36): a comp record's amount, already in the figures under it.
  "{amount} with tax": "含税 {amount}",
  "A round is still being sent or was just changed. Wait a moment and read the bill again.":
    "有一轮还在送出或刚有改动。请稍等后重新读取账单。",
  "Read the bill again": "重新读取账单",
  "Tip amount": "小费金额",
  "How the table pays": "付款方式",
  Cash: "现金",
  "The approval or reference code on the card machine slip. Never the card number.":
    "刷卡机小票上的授权码或参考号，不要填卡号。",
  "Cash total {amount} (rounded to 5 cents)": "现金应付 {amount}（按 5 分取整）",
  "Cash received": "实收现金",
  "Change {amount}": "找零 {amount}",
  "{amount} short": "还差 {amount}",
  "Record payment": "记录付款",
  "Cash received · {amount}": "已收现金 · {amount}",
  "Guests left without paying": "客人未付离开",
  "Record that the guests at table {table} left without paying {amount}? It is recorded under your name and stays in the reports as written off.":
    "确认 {table} 桌客人未付 {amount} 就离开？会记在你名下，作为核销留在报表中。",
  "Guests left without paying? A manager or the owner records it here.":
    "客人没付钱就走了？请店长或店主在这里登记。",
  "Record that a table's guests left without paying": "登记整桌客人未付离开",
  "Recorded by {name}: {tables}, {amount}": "{name}登记：{tables}，{amount}",
  "Recorded by someone no longer on staff: {tables}, {amount}":
    "已离职员工登记：{tables}，{amount}",
  "Yes, they left without paying": "确认，客人未付离开",
  "Paid bill for table {table}": "{table} 号桌已付账单",
  "Paid {time}": "付款时间 {time}",
  "Cash rounding": "现金取整",
  "Before cash rounding": "现金取整前",
  "Total paid": "实付合计",
  "Paid by": "付款方式",
  "Paid in full. Close the table when the guests have left.": "已全部付清。客人离开后关台。",
  "Print paid bill": "打印已付账单",
  "Cash payments could not be read.": "现金收款读取失败。",
  "Cash totals": "现金合计",
  "Cash refunds": "现金退款",
  "Net cash": "现金净实收",
  "Cash rounding {roundingMinor}": "现金取整 {roundingMinor}",
  "{recordedAfterOutageCount} cash payment(s) were recorded after an outage; they count on the day they were paid.":
    "{recordedAfterOutageCount} 笔现金收款是断网后补录的，按实际收款那天计入。",
  "Cash our system recorded for tables and counter orders. The till also holds cash from your own register, so compare this part only.":
    "这是本系统为桌台和柜台订单记录的现金。钱箱里还有你们自己收银机收的现金，只对这一部分。",
  "Problem with the food": "菜品有问题",
  "Guest asked": "客人要求",
  "Charged too much": "多收了",
  "A manager gives cash back. Ask an Owner or Store Manager to sign in with their PIN.":
    "现金退款由店长处理。请店主或店长用自己的 PIN 登录。",
  "That is more than is left of this cash payment.": "超过了这笔现金收款剩下的金额。",
  "The cash refund wasn't recorded. Try again.": "现金退款没有记录成功，请再试一次。",
  "Paid at the table": "在桌上付款",
  Rounds: "各轮合计",
  "Cash given back · {reason}": "已退现金 · {reason}",
  "Cash given back · {time}": "已退现金 · {time}",
  "Refunded to card · {time}": "已退到卡上 · {time}",
  "Refunded on the card machine · {time}": "已在刷卡机退款 · {time}",
  "Cash given back · {reason} · {time}": "已退现金 · {reason} · {time}",
  "Refunded to card · {reason} · {time}": "已退到卡上 · {reason} · {time}",
  "Refunded on the card machine · {reason} · {time}": "已在刷卡机退款 · {reason} · {time}",
  "From a paper slip during the outage. Already made? Don't make it again, just mark it done.":
    "断网时的纸单。已经做过就不要再做，直接点做好。",
  "It also shows in the kitchen, marked as from a paper slip. If it was already made, the kitchen marks it done and you mark it served.":
    "厨房屏也会显示这一轮，并标明来自纸单。已经做过的，请厨房直接点做好，你再点已上。",
  "As of": "更新于",
  "Rounds taken since then aren't here: add the paper slips.":
    "断网后新点的菜不在这里，要加上纸单。",
  "To pay {amount}": "待收 {amount}",
  "Confirm the refund": "确认退款",
  "Once recorded, it can't be changed.": "记下以后不能修改。",
  "Confirm: refund {amount} to the card": "确认退回卡上 {amount}",
  "Confirm: record {amount} refunded": "确认登记退款 {amount}",
  "Confirm: give back {amount} in cash": "确认退还现金 {amount}",
  "{amount} is going back to the guest's card.": "{amount} 正在退回客人的卡。",
  "{amount} went back to the guest's card.": "{amount} 已退回客人的卡。",
  "Recorded {amount} refunded on the card machine.": "已登记刷卡机退款 {amount}。",
  "Recorded {amount} given back in cash. Give it to the guest now.":
    "已记下退还现金 {amount}。请把钱交给客人。",
  "Recorded after an outage.": "断网后补录。",
  "Give cash back": "退现金",
  "Refund to the card": "退回客人的卡",
  "Record a card machine refund": "登记刷卡机退款",
  "Record {amount} refunded on the card machine": "登记已在刷卡机退款 {amount}",
  "Refunded on the card machine · {reason}": "已在刷卡机退款 · {reason}",
  "Make the refund on the card machine first, to the card that paid, then record it here. This only records it: no money moves from this screen.":
    "先在刷卡机上退回原付款的卡，再在这里登记。这里只做记录，不会动钱。",
  "The refund wasn't recorded. Try again.": "退款没有记录，请重试。",
  "Left to refund": "还可退",
  "  refunds not split by item are not taken off the next line":
    "  未按商品拆分的退款没有从下一行扣除",
  "Refund {amount} to the card": "退 {amount} 到客人的卡",
  "Refunded to the card · {reason}": "已退到卡上 · {reason}",
  "Going back to the card · {reason}": "正在退回卡上 · {reason}",
  "Card company refused · {reason}": "发卡方拒绝 · {reason}",
  "Amount to refund": "退款金额",
  "That is more than is left of this payment.": "超过了这笔付款剩余可退的金额。",
  "The refund wasn't sent. Try again.": "退款没有发出，请重试。",
  "A manager refunds this payment. Ask an Owner or Store Manager to sign in with their PIN.":
    "这笔款由经理退。请店主或店长用 PIN 登录。",
  "On its way to the card company. We keep sending it until they answer; you don't need to press again.":
    "正在发给发卡方。系统会一直发送直到对方答复，不用再按。",
  "It can take a few days to show on the guest's card.": "可能要几天才会显示在客人的卡上。",
  "A refused refund moved no money. You can refund it again.": "被拒绝的退款没有动钱，可以重新退。",
  "Paid at the table · part {number}": "在桌上付款 · 第 {number} 份",
  "This table's payment and refunds are shown above.": "这桌的付款和退款显示在上方。",
  "Amount to give back": "退还金额",
  "Up to {amount}": "最多 {amount}",
  "Give back {amount} in cash": "退还现金 {amount}",
  "Paper payment": "纸单补录",
  "Paid while the system was down (enter it from paper now)": "断网时已收款（现在按纸单补录）",
  "Within the last 3 days. It counts on the day it was paid.": "限 3 天内。按实际收款那天计入。",
  "Taking dishes off the bill was refused. Ask a manager to do it.":
    "从账单删菜被拒绝。请让店长操作。",
  "This table has paid. Give the guest money back from its payment instead.":
    "这桌已经付款。请改为从这笔付款里退钱给客人。",
  "The kitchen has marked one of these dishes started, so it stays on the bill. To not charge the table for it, comp it with a reason instead; the comp is recorded.":
    "厨房已把其中一道菜标记开始，所以它留在账单上。不想收这桌的钱，请注明原因免单，免单会被记录。",
  "This order changed since it was shown. Refresh it, then try again.":
    "这张订单在显示后有变动。请刷新后再试。",
  "These dishes were already made or served, so they stay on the bill. To not charge the table for them, comp them with a reason instead; the comp is recorded.":
    "这些菜已经做好或上桌，所以留在账单上。如果不想向这桌收这些菜的钱，请改为填写原因免单，免单会被记录。",
  "A manager comped or discounted this dish, so only a manager can take it off the bill: its comp is undone with it, and both are recorded. A dish the guest paid for with points stays on the bill.":
    "店长已为这道菜免单或打折，所以只有店长可以把它从账单取消：免单会一起撤销，两者都会被记录。客人用积分抵扣的菜留在账单上。",
  "The kitchen hasn't marked {dishes} started. If the guests may not want it, take it off the bill instead, so the kitchen stops it.":
    "厨房还没标记开始做{dishes}。客人可能不要的话，请改为从账单取消，厨房就会停做。",
  "This table has paid, so dishes can't come off its bill. A manager gives the guest money back from the table's payment instead; it is recorded.":
    "这桌已经付款，菜不能再从账单删除。请店长改为从这桌的付款里退钱给客人，退款会被记录。",
  "Comp these dishes": "为这些菜免单",
  "Tax rounding": "税额取整",
  "Comp them on the table's page": "到桌台页面免单",
  "Give money back from the payment": "从付款中退钱",
  "Ask a manager to comp them.": "请店长为这些菜免单。",
  "Take dishes off round {sequence}": "从第 {sequence} 轮删菜",
  "Choose dishes to take off round {sequence}": "请选要从第 {sequence} 轮删的菜",
  "bill goes down {amount} with tax": "账单减 {amount}（含税）",
  "Round {sequence} reads {round} on the bill; taking it all off takes {amount} off, because tax is worked out once on the whole bill.":
    "第 {sequence} 轮在账单上是 {round}；整轮删掉，账单减 {amount}，因为税按整张账单算一次。",
  "Tax is worked out once on the whole bill, so the bill goes down {amount}.":
    "税按整张账单算一次，所以账单减 {amount}。",
  "Tick the dishes the table won't be charged for. The kitchen stops them.":
    "勾选这桌不收钱的菜，厨房会停做。",
  "Take the whole round off · {amount}": "删掉整轮 · {amount}",
  "Take the whole round off": "删掉整轮",
  "Take these dishes off": "删掉这些菜",
  "Take off {amount}": "删掉 {amount}",
  "Taken off the bill · not charged": "已从账单删除 · 不收费",
  "Taken off the bill": "已从账单删除",
  "Total after dishes taken off": "删菜后合计",
  "Cancel checkout": "取消结账",
  "The table can order again; checkout is started again later.":
    "这桌可以继续点菜，之后再重新开始结账。",
  "This table changed since it was shown. It has been read again: try again.":
    "这桌在显示后有变动，已重新读取，请再试一次。",
  "On the table's bill": "记入本桌账单",
  "Guests left without paying · {amount} written off": "客人未付离开 · 已核销 {amount}",
  "Paid at the table · cash": "已在桌上付清 · 现金",
  "Paid at the table · card machine": "已在桌上付清 · 刷卡机",
  "Written off": "已核销",
  "Refunds are made by a manager.": "退款由店长操作。",
  "Nothing to pay · close when the guests leave": "无需付款 · 客人离开后关台",
  "Points used": "已用积分",
  "No dishes yet. Guests can still use points on the bill.":
    "还没有可换的菜。客人仍可用积分抵账单。",
  "Remove {dish}": "移除{dish}",
  "Add a dish": "添加一道菜",
  "Choose a dish": "选择一道菜",
  Dish: "菜品",
  "Points it costs": "所需积分",
  "Add this dish": "添加这道菜",
  "The guests left without paying. {amount} was written off. The reports list it apart; it isn't counted as sales or as money received.":
    "客人未付离开，已核销 {amount}。报表里单独列出，不计入销售和收款。",
  "Close the table when it has been cleared.": "收拾好以后关台。",
  "The table hasn't paid yet. Take the payment in Checkout above, or, if the guests left without paying, ask a manager or the owner to record it there.":
    "这桌还没付款。请在上方的结账里收款；如果客人未付离开，请店长或店主在那里登记。",
  "1 item is still being sent to the kitchen. Check again in a moment.":
    "有 1 道菜还在送往厨房，请稍后再查看。",
  "{count} items are still being sent to the kitchen. Check again in a moment.":
    "有 {count} 道菜还在送往厨房，请稍后再查看。",
  "Guests left without paying (written off) · {tables}": "客人未付离开（核销）· {tables}",
  "Tables written off could not be read.": "无法读取核销的桌。",
  "Guests left without paying (written off)": "客人未付离开（核销）",
  "These guests were recorded as leaving without paying. Not collected, so not in the takings above.":
    "这些客人已登记为未付离开。这笔钱没有收到，所以不计入上面的收款。",
  "A guest is paying the whole table on their phone right now. Wait for it, or stop the phone payment if they gave up.":
    "有客人正在用手机为整桌付款。请等一等；如果客人放弃了，可以停止手机付款。",
  "A guest is paying the whole table on their phone: {amount}.":
    "有客人正在用手机为整桌付款：{amount}。",
  "If the guest gave up, stop the phone payment to take it here. A payment they did finish is kept.":
    "如果客人放弃了，停止手机付款后可以在这里收款。客人已经完成的付款会保留。",
  "Stop the phone payment": "停止手机付款",
  "Stopping the phone payment…": "正在停止手机付款…",
  "Asking the payment company whether the guest finished paying. Don't take the payment another way until it answers.":
    "正在向支付公司确认客人是否已付完。收到答复前，请不要用其他方式收款。",
  "No answer came about stopping the phone payment, so it isn't known whether it stopped or whether the guest paid. The bill is being read again: check it before taking the payment another way.":
    "停止手机付款一直没有答复，还不知道是否已停止，也不知道客人是否已付款。正在重新读取账单：请先查看账单，再决定是否用其他方式收款。",
  "Guest's phone": "客人手机",
  "Paid at the table · guest's phone": "已在桌上付清 · 客人手机",
  "Table {table} is open. Guests scan the QR code on the table to join.":
    "{table} 号桌已开台。客人扫桌上的二维码就能加入。",
  "Table {table} has a new join code; the old one no longer works.":
    "{table} 号桌已换新入桌码，旧码不能再用。",
  "The request already completed. Its code cannot be displayed again. Replace the join code to get a new one.":
    "这次操作已经完成，入桌码不能再显示。需要的话请换一个新入桌码。",
  "The result is unknown. Press it again: the same request is sent, never twice.":
    "没能确认结果。请再按一次：发送的是同一个请求，不会做两次。",
  "Table {table} is clean and free for the next guests.":
    "{table} 号桌已清洁，可以接待下一桌客人。",
  "Table {table} is back to needing cleaning.": "{table} 号桌已改回待清洁。",
  "Table {table} is marked unavailable.": "{table} 号桌已设为暂不可用。",
  "Table {table} is available.": "{table} 号桌已可用。",
  "Table {table}: nothing is ready to serve any more.": "{table} 号桌：已经没有待上的菜。",
  "Table {table}: {summary}": "{table} 号桌：{summary}",
  "Table {table}: we could not confirm the dishes were marked served. Press it again: nothing is served twice.":
    "{table} 号桌：没能确认是否已记为上桌。请再按一次，不会重复记录。",
  "Table {table}: nothing was marked served. Open the table and check its dishes.":
    "{table} 号桌：没有记为上桌。请打开这桌查看菜品。",
  "Some dishes could not be confirmed as served. Press Serve all again: nothing is served twice.":
    "有些菜没能确认是否已记为上桌。请再按一次“全部上桌”，不会重复记录。",
  "Some dishes were not marked served. Open the table and check its dishes.":
    "有些菜没有记为上桌。请打开这桌查看菜品。",
  "Needs action": "需要处理",
  Free: "空桌",
  "Serving…": "正在上桌…",
  "Serve all": "全部上桌",
  "Take payment": "收款",
  "Sent · paid": "已发出 · 已收款",
  "Sent · waiting for payment": "已发出 · 等收款",
  "Order {order} with tax · tip {tip}": "订单 {order}（含税）· 小费 {tip}",
  "Tax included · no tip": "含税 · 无小费",
  "Tax included": "含税",
  " · cash rounded to 5 cents": " · 现金按 5 分取整",
  "Change to give: {amount}": "找零：{amount}",
  "Take {amount} in cash and count it.": "收现金 {amount}，点清。",
  "Enter what the guest handed you, then record it below.":
    "输入客人给的金额，再点下面的按钮记下。",
  "Enter {amount} on the card machine; the guest taps or inserts.":
    "在刷卡机上输入 {amount}，让客人刷卡或拍卡。",
  "When the machine says approved, record it below.": "刷卡机显示“已通过”后，点下面的按钮记下。",
  Cleaned: "已清洁",
  "Seats {capacity} · {open}": "{capacity} 座 · {open}",
  "Free tables": "空桌",
  "Opening…": "正在开台…",
  "Try opening again": "再试一次开台",
  "No table QR code": "没有桌台二维码",
  "{count} need you": "{count} 桌需要处理",
  "Show tables": "显示桌台",
  Undo: "撤销",
  "Tables by what they need": "按需要处理排列的桌台",
  "Nothing needs you right now.": "现在没有需要处理的桌。",
  "No free tables.": "没有空桌。",
  "No tables here.": "这里没有桌台。",
  "Table {table} is closed. Clean it, then mark it cleaned.":
    "{table} 号桌已关台。清洁后点“已清洁”。",
  "This table is paying the bill, so it can't be moved or merged, no one new can join and no new join code can be made.":
    "这桌正在结账，不能换桌或并桌，不能再有人加入，也不能换新的入桌码。",
  "This table's bill is settled, so it can't be moved or merged, no one new can join and no new join code can be made.":
    "这桌已结清，不能换桌或并桌，不能再有人加入，也不能换新的入桌码。",
  "Table {table} was closed on another device. Clean it, then mark it cleaned.":
    "{table} 号桌已在另一台设备上关台。清洁后点“已清洁”。",
  "Table {table} was closed on another device and is free for the next guest.":
    "{table} 桌已在另一台设备上关闭，下一位客人可以直接用。",
  "Choose a table to serve it, take its payment or close it.": "选一桌来上菜、收款或关台。",
  "open {open}": "已开 {open}",
  "pays at the end": "最后一起付",
  "pays each round": "每轮先付",
  "Nothing ordered yet.": "还没有点菜。",
  "Open this table": "开这桌",
  "Table {table} has no table QR code yet, so guests can't join it.":
    "{table} 号桌还没有桌台二维码，客人无法加入。",
  "Open table": "开台",
  "More for this table": "这桌的其他操作",
  "Take an order for the table": "替客人点一轮",
  // b63 (T15): "换入桌码" read oddly; it gives the table another join code.
  "Try the new join code again": "再试一次换一个加入码",
  "New join code": "换一个加入码",
  "Mark unavailable": "设为暂不可用",
  "Mark available": "设为可用",
  "Confirm the payment": "确认收款",
  Bill: "账单",
  "Cash due (rounded to 5 cents)": "应收现金（按 5 分取整）",
  "Change to give": "找零",
  // b63 (T15): on the paid record.
  "Change given": "已找零",
  // b63 (F39): the staff round, before and after sending.
  "Sending replaces this table's join code that nobody has used yet; guests already at the table stay joined.":
    "发送后，这桌还没人用过的加入码会失效；已加入的客人不受影响。",
  "{amount} with tax goes on the table's bill; the table pays at the end.":
    "含税 {amount} 已记到这桌账上，最后一起付。",
  "How this part is paid": "这份怎么付",
  "Charged on the card machine": "刷卡机实收",
  "Count the cash first. Once recorded, only a manager can refund it.":
    "请先点清现金。记下以后不能修改，只能由店长退款。",
  "Check the card machine shows Approved first. Once recorded, only a manager can refund it.":
    "请先确认刷卡机上已显示“批准”。记下以后不能修改，只能由店长退款。",
  "Confirm {amount} cash received": "确认已收现金 {amount}",
  "Confirm {amount} paid": "确认已收 {amount}",
  "Choose a tip to take payment": "先选小费再收款",
  "Nothing to pay: everything on this bill was taken off. Close the table when the guests leave.":
    "不用收款：这张账单上的菜已全部减免。客人离开后关台即可。",
  "If the guests have left, a manager closes out the open rounds (cancelling or refunding them).":
    "如果客人已经离开，由店长处理还没结束的轮次（取消或退款）。",
  "When the guests have left, close the table: its order is closed and it waits for cleaning.":
    "客人离开后关台：这桌的订单结束，桌子等待清洁。",
  "Asked for staff": "叫了店员",
  "Paid round to accept": "有已付的轮次待接单",
  "Payment not confirmed": "付款未确认",
  "Round not paid yet": "有轮次还没付款",
  "1 dish ready for the guest to collect": "1 道菜已做好，等客人到柜台取",
  "{count} dishes ready for the guests to collect": "{count} 道菜已做好，等客人到柜台取",
  "1 dish ready to serve": "1 道做好待上",
  "{count} dishes ready to serve": "{count} 道做好待上",
  "Paid · close when the guests leave": "已付清 · 客人走后关台",
  "Waiting for payment": "待收款",
  "Open a long time": "开了很久",
  "Kitchen is making it": "厨房在做",
  "Everything served": "都上齐了",
  "Table {table} has no table QR code yet, so guests can't join it and orders can't be taken for it.":
    "{table} 号桌还没有桌台二维码，客人无法加入，也不能替这桌点单。",
  "ask the guest": "请问客人",
  "being cancelled": "正在取消",
  "{minutes} min left": "还剩 {minutes} 分钟",
  "Food quality": "菜品质量问题",
  "Wrong dish served": "上错菜",
  Goodwill: "致歉/好意",
  "Only a manager can comp or discount dishes.": "只有店长可以免单或折让。",
  "A guest is paying the table on their phone. Wait for it, or stop it first.":
    "客人正在用手机付这桌的钱。请等付款结束，或先停止手机付款。",
  "One of these dishes hasn't reached the kitchen yet. Take it off the bill instead, so it isn't made.":
    "其中有菜还没到厨房。请把它从账单上取消，这样就不会做了。",
  "One of these dishes already has a comp or discount. Refresh the table.":
    "其中有菜已经免单或折让过。请刷新这桌。",
  "Fewer of these dishes are left to comp than you chose. Refresh the table, then choose again.":
    "可以免单的份数比你选的少了。请刷新这桌，再重新选。",
  "{dish} ({count} comped already)": "{dish}（已免单 {count} 份）",
  "{dishes}: comped in part already, so the rest can only be comped (free).":
    "{dishes}已免单一部分，剩下的只能免单。",
  "Dishes to comp": "免单份数",
  "{comped} of {quantity}": "{quantity} 份中的 {comped} 份",
  "{comped} of {quantity} × {dish}": "{dish} · {quantity} 份中的 {comped} 份",
  "{comped} of {quantity} × {dish} comped": "{dish} · 免单 {quantity} 份中的 {comped} 份",
  "{comped} of {quantity} comped": "免单 {quantity} 份中的 {comped} 份",
  "This table changed since it was shown. Refresh it, then try again.":
    "这桌在显示后有变化。请刷新后再试。",
  "Comp or discount": "免单或折让",
  "Comp or discount dishes on this table's bill. It comes off the bill before the table pays and stays in the reports.":
    "为这桌账单上的菜免单或折让。付款前从账单减掉，并保留在报表里。",
  "How much": "减多少",
  "Comp (free)": "免单",
  "Percent off": "打折",
  "Amount off (one dish)": "减一个金额（单道菜）",
  "Percent off (1–99)": "减百分之几（1–99）",
  "Amount off before tax": "税前减多少",
  "Tax comes off in proportion.": "税按比例一起减。",
  "An amount off is for one dish at a time.": "减金额一次只能用于一道菜。",
  "Recorded with your name and reason. It can't be deleted.": "会记录你的名字和原因，不能删除。",
  "Choose dishes, an amount and a reason": "请选菜、减多少和原因",
  "Working out the amount…": "正在算减多少…",
  "Work out the amount again": "重新算减多少",
  "We couldn't work out the amount. Check the connection, then try again.":
    "没能算出减多少。请检查网络，然后重试。",
  "Comp {amount}": "免单 {amount}",
  // b63 (F36): the comp's confirm step, as the cash payment's.
  "{what} · bill goes down {amount} · {reason}": "{what} · 账单减 {amount} · {reason}",
  "Comp {dishes}": "免单：{dishes}",
  "Discount {dishes}": "打折：{dishes}",
  "{percent}% off {dishes}": "{dishes} 减 {percent}%",
  Confirm: "确认",
  "price {amount}": "价格 {amount}",
  "Take {amount} off": "减 {amount}",
  Comped: "已免单",
  "{percent}% off": "减 {percent}%",
  Discounted: "已折让",
  "Comps and discounts could not be read.": "免单/折让读取失败。",
  "Comps and discounts by a manager": "店长免单/折让",
  "Comps and discounts": "免单/折让",
  "Taken off bills": "从账单减掉",
  "Decided today by a manager, with a reason, before the table paid. Not collected, so not in the takings above. This amount includes the tax taken off; Reports show comps before tax. Points guests used are not comps and are not included.":
    "今天由店长在付款前决定并写明原因。没有收这笔钱，所以不在上面的收款里。此金额含减免的税；报表显示税前金额。客人用积分抵扣的不算免单，不含在内。",
  "Comps and discounts by a manager · {dishes}": "店长免单/折让 · {dishes}",
  Comps: "免单/折让",
  "Comp or discount dishes before the table pays": "付款前给菜免单或折让",
  "Take new rounds on paper slips (table and round) and pass them to the kitchen.":
    "新点的菜写在纸单上（桌号和第几轮），交给厨房。",
  "Tick each dish on the slip when it is served.": "每道菜上桌后在纸单上打勾。",
  "A comp or discount is the manager's decision: write the dish, how much and the reason on the slip, with the manager's name.":
    "免单或折让由店长决定：在纸单上写明哪道菜、减多少、原因和店长姓名。",
  "Take the table's payment on the card machine or in cash as usual. Write the table, amount, tip, time and the slip's reference code (cash: received and change). Never write a card number.":
    "照常用刷卡机或现金收这桌的钱。记下桌号、金额、小费、时间和刷卡单上的单号（现金记实收和找零）。不要记卡号。",
  "Enter its paper rounds: Take order for table, tick Recorded after an outage.":
    "补录纸单上的轮次：点“为桌台点单”，勾选“停电/断网后补录”。",
  "Mark the dishes served.": "把菜记为已上桌。",
  "Manager: record the comps and discounts from the slips first. They can't be added once the payment is recorded.":
    "店长先按纸单补录免单/折让。收款记下后就不能再加。",
  "Start checkout, check the bill matches the paper, choose the tip, tick Paid while the system was down with the time, and record the payment.":
    "开始结账，核对账单和纸单一致，选小费，勾选“断网时已收款”并填时间，再记下收款。",
  "Close the table, then mark it cleaned.": "关台，清洁后点“已清洁”。",
  "Whole bill to pay after comps": "整桌账单减免后应付",
  "Subtotal after comps": "减免后小计",
  "Tax worked out again after comps": "减免后整单重算的税差",
  "Whole bill to pay": "整桌账单应付",
  "Whole bill to pay, with {tables}": "整桌账单应付（含 {tables}）",
  "Whole bill to pay after comps, with {tables}": "整桌账单减免后应付（含 {tables}）",
  "Before closing": "打烊前",
  "After closing": "打烊后",
  "After closing: check today's summary": "打烊后：看一眼今天的营业小结",
  "After closing: {tables} not paid yet · {amount}": "打烊后：还有 {tables}没结账 · {amount}",
  "After closing: every table is paid": "打烊后：桌都结完了",
  "Today's net taken {amount} · look over today's summary":
    "今天净实收 {amount} · 看一眼今天的营业小结",
  "Before closing: check today's summary": "打烊前：看一眼今天的营业小结",
  "Before closing: {tables} not paid yet · {amount}": "打烊前：还有 {tables}没结账 · {amount}",
  "Before closing: every table is paid": "打烊前：桌都结完了",
  "Today's net taken {amount} · look over today's summary before you close":
    "今天净实收 {amount} · 打烊时看一眼今天的营业小结",
  "See today's summary": "查看今天的小结",
  "Today's summary": "今天的小结",
  "Sales by period": "按时段报表",
  "Online (guest's phone)": "线上（客人手机）",
  "Today's summary · {date}": "今天的营业小结 · {date}",
  "Contact removed at the guest's request. The order and payment are not changed.":
    "已按客人要求删除联系方式。订单和付款不受影响。",
  "Remove {name}'s phone or email from this order? Do this only when the guest asks. The order and payment are not changed.":
    "要从这笔订单中删除{name}的电话或邮箱吗？只在客人要求时删除。订单和付款不受影响。",
  "Your role can't remove a guest's contact. Ask a manager.":
    "你的角色不能删除客人的联系方式，请找店长。",
  "Not sure the contact was removed. Remove again; it is only removed once.":
    "不确定联系方式是否已删除。请再删一次，只会删除一次。",
  "Remove again": "再删一次",
  "Your sign-in has ended. Sign in again, then remove the contact.":
    "你的登录已结束。请重新登录后再删除联系方式。",
  "This order isn't in this store's orders, so nothing was removed. Reload the order.":
    "这笔订单不在本店的订单里，没有删除任何内容。请重新加载订单。",
  "This couldn't be sent, so nothing was removed. Reload the order and try again.":
    "没能发送，没有删除任何内容。请重新加载订单后再试。",
  "Remove contact": "删除联系方式",
  "Open now": "营业中",
  "Closed · today's books still open": "已打烊 · 今天的账还没结",
  "Day closed": "营业日已结束",
  "Business day {startsAt} – {endsAt}": "营业日 {startsAt} – {endsAt}",
  Sales: "营业额",
  "Since opening, paid and comped in full": "开门以来，含已付和整轮免单",
  "Taken, by payment method": "实收（按付款方式）",
  "Tips shown apart": "小费另列",
  Method: "方式",
  Taken: "实收",
  "Cash given back": "现金退款",
  "Total taken": "合计实收",
  "Net taken": "净实收",
  "Online net": "线上净实收",
  "All payment methods": "所有付款方式",
  "Online, card machine and cash together, minus refunds: the Net taken in Reports.":
    "线上、刷卡机和现金合计减去退款，即报表里的净实收。",
  "Not counting {amount} taken back after refunds made by mistake, which is in Card machine net and Net cash.":
    "不含退款弄错后收回的 {amount}，这笔钱算在刷卡机净实收和现金净实收里。",
  "Card machine: when you close, run its batch (settlement). The batch total should be {amount} (tips included, refunds taken off). If it differs, check each table's card payment.":
    "刷卡机：打烊时做一次批结。批结单总额应是 {amount}（含小费，已减退款）。对不上时逐桌核对刷卡记录。",
  "The cash drawer also holds cash taken on your own register. This figure is only the cash this system recorded (tables and counter orders): count the two apart.":
    "钱箱里还有你们自己收银机收的现金。这里只算本系统记下的现金（桌台和柜台订单），两者分开数。",
  "Tables not paid yet": "还没结账的桌",
  "Every table is paid": "桌都结完了",
  "Tonight: every table is paid": "今晚的桌都结完了",
  "Check against the machine and drawer": "和刷卡机、钱箱核对",
  "of which cash rounding {amount}": "其中现金取整 {amount}",
  "Tables and counter, tips included. The machine's batch also holds card sales rung up on your own register, so it can be higher.":
    "含桌台和柜台，含小费。刷卡机批次还包括你自己收银机刷的卡，可能更高。",
  "{tables} · {amount} to take before closing": "{tables} · 打烊前要收 {amount}",
  "Checking out": "结账中",
  "Take each table's payment before closing. If guests left without paying, a manager or the owner records it on the table.":
    "打烊前请收款；客人已离开没付的，由店长或店主在桌台登记“客人未付离开”。",
  "not taken": "不是实收",
  "Refunds and cancellations": "退款和取消",
  "Listed only, not sales": "只列出来，不算销售",
  "Dishes taken off a bill before payment": "付款前删掉的菜",
  "Dishes cancelled after payment (refunded)": "付款后取消的菜（已退款）",
  "Rounds and orders cancelled unpaid": "未付款取消的轮次和订单",
  "Matches the day-end settlement": "和日结对得上",
  "Doesn't match the day-end settlement": "和日结对不上",
  "Some of today's payments are not counted in these figures yet. Refresh; if it stays, check the day in Settlement and tell the manager before closing.":
    "今天有些付款还没算进这些数字。请刷新；如果还是这样，到“结算”核对当天，并在打烊前告诉店长。",
  "These are the reports' figures for today so far, from the same records as the settlement made when this business day ends. Payments taken after the business day ends count on the next day.":
    "这些是报表“今天到目前为止”的数字，和营业日结束时的日结用同一来源。营业日结束后再收的款算在下一天。",
  "Reading today's figures…": "正在读取今天的数字…",
  "The store's records are busy with orders and payments. Refresh in a minute.":
    "门店记录正忙于订单和付款，请一分钟后刷新。",
  "Can't reach the store system": "连不上门店系统",
  "Can't reach the store system · showing the figures from {time}":
    "连不上门店系统 · 显示 {time} 的数字",
  "Card and cash taken since then are not counted yet. At closing, check the card machine's batch and the cash this system recorded against your paper slips; once the slips are entered, this page and the settlement made when this business day ends include them.":
    "此后收的刷卡和现金还没算进来。打烊时用刷卡机批结单和钱箱里本系统记下的现金对照纸单；纸单补录后，这一页和营业日结束时的日结都会算上。",
  "Business day from {startsAt}": "营业日从 {startsAt} 开始",
  "Paid, guests still seated": "已付清，客人还在座",
  "{name}: {openItemCount} not served yet. Serve them when they're ready (Serve all on the table). Dishes the kitchen hasn't marked started can be taken off their round before the table pays.":
    "{name}：{openItemCount}还没上。做好后上菜（在桌台上点“全部上桌”）。厨房还没标记开始的菜，可以在这桌付款前从那一轮删掉。",
  "{name}: paid with the table, {openItemCount} not served yet. Serve them when they're ready, then close the table. If the guests left without them, a manager gives the money back from the table's payment.":
    "{name}：已随整桌付清，还有 {openItemCount}没上桌。做好后上桌，再关台。如果客人没等到就走了，由店长从这桌的付款里退钱。",
  "Dishes still to serve": "还没上的菜",
  "Last orders at {time}. After that guests can't order from their phones; you can still add a round for a table.":
    "{time} 停止接单。之后客人不能再用手机下单；你仍可以替客人加一轮。",
  "Guests stopped ordering from their phones at {time} (last orders). You can still add a round for a table.":
    "{time} 已停止接单，客人不能再用手机下单。你仍可以替客人加一轮。",
  "Paid at the table · split bill": "已在桌上付清 · 分单",
  cash: "现金",
  "guest's phone": "客人手机",
  "card machine": "刷卡机",
  "All together": "整桌一起",
  "Split evenly": "平均分",
  "Each pays own rounds": "按轮次分",
  "By dish": "按菜分",
  "By dish · {count} parts": "按菜分 · {count} 份",
  Dishes: "菜品",
  "Who pays for {dish}": "{dish}谁付",
  "Everyone shares": "大家平分",
  "Split this way": "按这样分",
  "Give every part a dish, or let everyone share one.": "每一份都要有菜，或者留一道大家平分。",
  shared: "平分",
  People: "人数",
  "Fewer people": "减少人数",
  "More people": "增加人数",
  "Split again": "重新分",
  "Split in {count}": "分成 {count} 份",
  "Each phone pays the rounds it sent; move a round to another part if needed.":
    "每台手机付自己点的轮次；需要时可以把某一轮挪到别的份。",
  "entered by staff": "店员替桌下",
  "phone {number}": "手机 {number}",
  "Part for round {number}": "第 {number} 轮归哪一份",
  "Part {number}": "第 {number} 份",
  // b63 (F40): the cash to ask for a part, and how it is made up.
  "Part {number} · {cash} cash": "第 {number} 份 · 现金 {cash}",
  "Part {number} · {cash} cash ({details})": "第 {number} 份 · 现金 {cash}（{details}）",
  "{amount} + {tip} tip": "{amount}，小费 {tip}",
  "{base} + {cents}¢ rounding": "{base}，取整 +{cents}¢",
  "{base} − {cents}¢ rounding": "{base}，取整 −{cents}¢",
  "Split by rounds": "这样分",
  "Use at least two parts, each with a round.": "至少分两份，每份至少一轮。",
  "The bill changed after it was split. Split it again before taking payments.":
    "分单以后账单有变化，请重新分再收款。",
  Parts: "各份",
  "Paid {amount} · {method}": "已付 {amount} · {method}",
  "A guest is paying on their phone": "客人正在手机上付",
  "To collect": "待收",
  "Collect this part": "收这一份",
  // Batch 58 (v15 b57 live): as the guest's phone says it.
  "{paid} of {count} parts paid · {amount} to go":
    "{count}\u00a0份付了 {paid}\u00a0份 · 还差 {amount}",
  // b63 (F31): paying every part does not close the table; staff close it when the guests leave.
  "When every part is paid, close the table after the guests leave.":
    "每份都付清后，客人离开再关台。",
  "If the network is down, take each part as usual, note the part number on paper and record it later.":
    "断网时照常收，在纸上记下份号，恢复后逐份补录。",
  "A part is already paid or a guest is paying, so the split can't change now.":
    "已经有一份付了或客人正在付，现在不能改分法。",
  "The bill couldn't be split. Read the bill again and try once more.":
    "没能分单，请重新读取账单再试一次。",
  "Collect part {number} of {count}": "收第 {number} 份，共 {count} 份",
  "This part with tax": "这一份含税",
  "Split evenly · {count} parts": "平均分 · {count} 份",
  "Each pays own rounds · {count} parts": "按轮次分 · {count} 份",
  "Split the bill": "分单",
  "Record that the guests at table {table} left without paying the {count} parts still unpaid ({amount})? The parts already paid stay paid. It is recorded under your name and stays in the reports as written off.":
    "确认 {table} 号桌的客人没付剩下的 {count} 份（{amount}）就走了？已付的份不变。会记在你名下，作为核销留在报表里。",
  "Guests left without paying the rest": "客人没付剩下的就走了",
  "Phones at this table": "这桌的手机",
  "The phones at this table could not be read. They are read again with the table.":
    "读不到这桌的手机，会随桌台一起重读。",
  "That didn't go through. Read the table again and retry.": "没有完成。请重新读取这桌后再试。",
  "Phone {number} just joined.": "手机 {number} 刚加入。",
  "Remove from this table": "移出这桌",
  "Pause joining by scan": "暂停扫码加入",
  "Resume joining by scan": "恢复扫码加入",
  "1 phone at this table": "这桌有 1 台手机",
  "{count} phones at this table": "这桌有 {count} 台手机",
  "Joining by scan is paused. New guests need a join code from you or the host.":
    "扫码加入已暂停。新客人要向你或桌主要入桌码。",
  "Guests join by scanning the table's QR code.": "客人扫这桌的二维码就能加入。",
  "Phone {number}": "手机 {number}",
  removed: "已移出",
  left: "已离开",
  "joined {time}": "{time} 加入",
  "Remove phone {number}? It can no longer see this table or order. Its rounds stay on the bill.":
    "移出手机 {number}？它不能再看这桌或下单，已点的轮次仍在账单上。",
  Keep: "保留",
  "Remove phone {number}": "移出手机 {number}",
  " · Phone {number}": " · 手机 {number}",
  "Round waiting for your OK": "有一轮等你确认",
  "Phone {number} just joined": "手机 {number} 刚加入",
  "check it belongs to this table": "看看是不是这桌的客人",
  "first round from a new phone": "新手机的第一轮",
  "many rounds from one phone in a short time": "同一台手机短时间内送出很多轮",
  "many rounds from this table in a short time": "这桌短时间内送出很多轮",
  "Rounds waiting for your OK": "等你确认的轮次",
  "{round} is waiting for your OK": "{round}等你确认",
  "It has not gone to the kitchen. Check it with the table, then send it or cancel it.":
    "还没送厨房。和这桌核对后，送厨房或取消。",
  "Cancel {round}? Nothing was made or paid; it stays on the records as cancelled.":
    "取消{round}？还没做也没付款，记录里保留为已取消。",
  "Cancel this round": "取消这一轮",
  "Send to kitchen": "送厨房",
  "Ordering from guests' phones": "客人用手机点餐",
  "A new phone's first round waits for staff OK before the kitchen":
    "新手机的第一轮要店员确认后才送厨房",
  "Tables that pay at the end. Rapid ordering always waits: a phone's 4th round or a table's 7th within 10 minutes.":
    "只用于最后结账的桌。短时间大量下单总会先等确认：同一台手机 10 分钟内第 4 轮，或同一桌第 7 轮。",
  "A manager changes this.": "由店长修改。",
  "When guests at one table pay on their phones, start with": "同桌客人用手机付款时，默认：",
  "The whole table": "付全桌",
  "Guests paying by dish": "客人手机按菜付",
  "Payments by dish": "按菜付的款",
  "Every dish is paid.": "每道菜都已付清。",
  "We couldn't work out what is left to pay just now. Refresh the bill and try again.":
    "暂时算不出还剩多少要付。请刷新账单再试。",
  "Every dish is chosen; waiting for the guests' payments to finish.":
    "每道菜都有人选了，等客人付款完成。",
  "Not chosen yet · {amount}. Take it at the counter below.":
    "还没人选 · {amount}。可以在下面收银处收。",
  "Each dish is paid once. If a guest's card fails, their dishes come back here. If the network is down, take the rest as usual and record it later.":
    "每道菜只付一次。客人刷卡失败，那几道菜会回到这里。断网时照常收剩下的，之后再补录。",
  "Take the rest at the counter": "在收银处收剩下的",
  "The rest with tax": "剩下的（含税）",
  "Record that the guests at table {table} left without paying the dishes still unpaid ({amount})? What guests already paid stays paid. It is recorded under your name and stays in the reports as written off.":
    "记录 {table} 桌客人没付剩下的菜（{amount}）就走了？客人已付的照旧算已付。会记在你名下，并作为坏账留在报表里。",
  "What each guest added": "各付各加的菜",
  "For tables that pay per round and tables that pay at the end. Guests can always choose the other, or pick the dishes they pay for.":
    "先付款和最后结账的桌都适用。客人随时可以改选另一种，或自己选要付的菜。",
  "Remove phone {number} from this table": "把手机 {number} 移出这桌",
  "Check it belongs to this table. If not, remove it below. To stop it joining again by scan, also pause joining by scan.":
    "检查它是不是这桌的。不是的话在下面移出；要防止它再扫码加入，还要暂停扫码加入。",
  "Check it belongs to this table. If not, remove it below.":
    "检查它是不是这桌的。不是的话在下面移出。",
  "Also pause joining by scan": "也暂停扫码加入",
  Hidden: "已隐藏",
  "Missing a name": "缺中文名或英文名",
  "The menu could not be read. Check the connection and try again.": "读不到菜单。检查网络后再试。",
  "Reading the menu…": "正在读取菜单…",
  "Offline. Nothing was confirmed; try again when you are back online.":
    "已断网，没有生效；联网后再试。",
  "That didn't go through. Read the menu again and retry.": "没有完成。请重新读取菜单后再试。",
  "New order saved. Guests see it when the menu is listed.": "新顺序已保存，菜单上架后客人看到。",
  "Someone changed the menu meanwhile. Read it again, then move the dishes again.":
    "这期间有人改了菜单。请重新读取，再调整顺序。",
  "{item} shows to guests again.": "{item}重新对客人显示。",
  "{item} is hidden from guests.": "{item}已对客人隐藏。",
  "Show to guests": "对客人显示",
  Hide: "隐藏",
  "Drag to move this dish": "拖动调整这道菜的位置",
  "No English name": "没有英文名",
  "No Chinese name": "没有中文名",
  "Move {item} up": "把{item}上移",
  "Move {item} down": "把{item}下移",
  "Search dishes": "搜索菜品",
  "English or Chinese name": "中文名或英文名",
  "Show only": "只看",
  "Clear the search and filters to reorder dishes.": "清空搜索和筛选后才能调整顺序。",
  "You moved dishes. Save the new order; guests see it when the menu is listed.":
    "你调整了顺序。保存后，菜单上架时客人看到。",
  "A new order is saved and not listed yet. Guests still see the listed menu.":
    "新顺序已保存，还没上架；客人看到的仍是已上架的菜单。",
  "Save order": "保存顺序",
  "Open the menu to list it": "打开菜单去上架",
  "No dishes match.": "没有符合的菜。",
  "Not on the menu": "不在菜单上",
  "Listed. Guests see the menu as it is now.": "已上架，客人看到的就是现在的菜单。",
  "This menu has not been listed yet. Guests do not see it.": "这份菜单还没上架，客人看不到。",
  "There are saved changes not listed yet. Guests still see the listed menu.":
    "有已保存但还没上架的改动；客人看到的仍是已上架的菜单。",
  "Listing…": "正在上架…",
  "List it": "上架",
  "A manager or the owner lists the menu.": "由店长或店主上架菜单。",
  "Open the menu": "打开菜单",
  "Allergens not declared": "未申报过敏原",
  "Allergens from its recipe": "过敏原来自配方",
  "No allergens": "不含过敏原",
  "Contains {list}": "含{list}",
  "May contain {list}": "可能含{list}",
  // Batch 56: a sentence of its own, ended in the language's full stop ("含花生。", never "含花生.").
  "Contains {list}.": "含{list}。",
  "May contain {list}.": "可能含{list}。",
  "Allergens of {item}": "{item}的过敏原",
  "This dish has a recipe, so its allergens come from the recipe's ingredients.":
    "这道菜有配方，过敏原来自配方里的配料。",
  "Open recipes": "打开配方",
  "Allergens of {item} saved. Guests see them when the menu is listed.":
    "{item}的过敏原已保存。菜单上架后客人能看到。",
  "Allergens declared by staff": "员工申报的过敏原",
  "Not a costed recipe and not used for stock. Mark each allergen the dish contains or may contain.":
    "这不是计算成本的配方，也不用于库存。请标出这道菜含有或可能含有的每种过敏原。",
  "This store keeps stock and recipes. Replace these declared allergens with a real recipe for this dish.":
    "本店已使用库存与配方。请为这道菜建立真正的配方，替换这里申报的过敏原。",
  No: "不含",
  "May contain": "可能含有",
  "Save allergens": "保存过敏原",
  "The Brand's allergen list is not approved yet. Approve it under Allergens, then declare the dish's allergens.":
    "品牌的过敏原清单还没有批准。请先在“过敏原”里批准，再申报这道菜的过敏原。",
  "This store has no kitchen station yet. Set one up under Kitchen, then declare the dish's allergens.":
    "本店还没有厨房档口。请先在“厨房”里设置，再申报这道菜的过敏原。",
  "This dish has a recipe, so its allergens come from the recipe's ingredients. Change them on the recipe.":
    "这道菜有配方，过敏原来自配方里的配料。请在配方里修改。",
  "Edit {item}": "编辑{item}",
  "→ {price} when listed": "→ 上架后 {price}",
  "New dish": "新建菜品",
  "New section": "新建分类",
  "Section added. Guests see it when the menu is listed.": "分类已添加。菜单上架后客人能看到。",
  "English name": "英文名",
  "English description": "英文说明",
  "Chinese description": "中文说明",
  "Price ($)": "价格（元）",
  "Choose a section": "选择分类",
  "Not on the menu. Choose its section: saving puts it on the menu there (guests see it once the menu is listed).":
    "不在菜单上。请选择它的分类：保存后它会放进这个分类（菜单上架后客人才看得到）。",
  Section: "分类",
  "Enter the price like 12.88.": "价格请写成 12.88 这样。",
  "Choice groups": "规格组",
  "No choice groups yet.": "还没有规格组。",
  "Add choice groups": "添加规格组",
  "Extra ($) for {choice}": "{choice}加价（元）",
  "I checked every allergen of this dish.": "我已逐项核对这道菜的过敏原。",
  "1 allergen is not answered yet. Answer Contains, May contain or No for each one.":
    "还有 1 种过敏原没有回答。请逐项选择“含有”“可能含有”或“不含”。",
  "{count} allergens are not answered yet. Answer Contains, May contain or No for each one.":
    "还有 {count} 种过敏原没有回答。请逐项选择“含有”“可能含有”或“不含”。",
  "Answer every allergen to save: {count} left.": "每种过敏原都回答后才能保存：还剩 {count} 项。",
  "A row left blank is never taken as No.": "没有回答的一项不会当作“不含”。",
  "Tick the allergen check to save.": "勾选过敏原核对后才能保存。",
  "Answer every allergen with Contains, May contain or No. Nothing was declared, so the dish is not on sale until every one is answered.":
    "请为每种过敏原选择“含有”“可能含有”或“不含”。这次没有申报，全部回答之前这道菜不能上架。",
  "Save dish": "保存菜品",
  "{item} saved. Guests see it when the menu is listed.": "{item}已保存。菜单上架后客人能看到。",
  "{item}: guests at this Store pay {price} from now.": "{item}：本店客人从现在起付 {price}。",
  "Its other changes go live when the menu is listed.": "其他改动在菜单上架后生效。",
  "Nothing else changed, so there is nothing to list.": "其他内容没有改动，无需上架。",
  "Extra prices": "加料价格",
  "{dish}, {choice}: +{to} (new)": "{dish}，{choice}：+{to}（新）",
  "{dish}, {choice}: +{from} → +{to}": "{dish}，{choice}：+{from} → +{to}",
  "a choice": "一个选项",
  "New dishes go on sale at the other Stores once listed. A Store that should not sell one hides it there.":
    "上架后，新菜在其他门店也开始卖。哪家门店不卖，就在那家门店隐藏。",
  "New dishes stay hidden at the other Stores until each Store shows them to guests.":
    "新菜在其他门店仍对客人隐藏，要各门店自己“显示给客人”。",
  "{store}, 1 dish: {dishes}": "{store}，1 道菜：{dishes}",
  "{store}, {count} dishes: {dishes}": "{store}，{count} 道菜：{dishes}",
  "another Store": "另一家门店",
  "The dish could not be read. Check the connection and try again.":
    "读不到这道菜。请检查网络后重试。",
  "Reading the dish…": "正在读取菜品…",
  "Someone else's price changes are waiting to be listed. They list them first, then try again.":
    "有其他人的改价还没有上架。请他们先上架，再重试。",
  "That section is no longer on the menu. Read the menu again and choose a section.":
    "这个分类已不在菜单上。请重新读取菜单，再选择分类。",
  "This dish has more than one size. Change it on the Products page.":
    "这道菜有多个规格。请在“商品”页修改。",
  "Sizes of {item}": "{item}的规格",
  "Back in stock: {item}": "恢复供应：{item}",
  "Sold out today: {item}": "今日售罄：{item}",
  "Listing… New prices go live first, then the menu. This usually takes under a minute, up to two when the system is busy. Guests keep ordering throughout.":
    "正在上架… 新价格先生效，菜单随后生效，通常不到一分钟，系统忙时最多两分钟。客人可以一直点单。",
  "Saving… List it once the menu shows what you saved.": "正在保存… 菜单显示刚保存的内容后再上架。",
  "Reading the menu again to show what you saved. List it once it shows.":
    "正在重新读取菜单，以显示刚保存的内容。显示后再上架。",
  "List it once the menu is read again and shows what you saved.":
    "菜单重新读取并显示刚保存的内容后再上架。",
  "Taking longer than usual. Nothing needs doing; this page says when it is listed.":
    "比平时久。不需要做什么，上架完成后这里会显示。",
  "{seconds} s": "{seconds} 秒",
  "A listing is under way or stopped part-way. New prices are already live; guests still see the rest of the menu as it was. If nothing changes in a minute, continue it.":
    "上架正在进行或中途停止。新价格已经生效，菜单的其他部分客人仍看到原来的样子。如果一分钟后仍没有变化，请继续上架。",
  "Continue listing": "继续上架",
  "New choice group": "新建规格组",
  "Give the group a name and at least one choice, each with its own name.":
    "请给规格组起名，并至少填一个选项，每个选项名字不同。",
  "Group name (English)": "规格组名（英文）",
  "Group name (Chinese)": "规格组名（中文）",
  "Guests choose": "客人选择",
  One: "选一个",
  "Any number, or none": "可多选，也可不选",
  "Required; the first choice is the default": "必选；第一个选项为默认",
  "Choice {n} (English)": "选项 {n}（英文）",
  "Choice {n} (Chinese)": "选项 {n}（中文）",
  "Add a choice": "再加一个选项",
  "Make the group": "建立规格组",
  "New combo": "新套餐",
  "Combo price ($)": "套餐价（$）",
  "The combo could not be read. Check the connection and try again.":
    "读不到这个套餐。请检查网络后重试。",
  "Reading the combo…": "正在读取套餐…",
  "Guests pay the combo price once and choose in each part. The kitchen makes each chosen dish on its own.":
    "客人按套餐价付一次，每组里选菜。厨房把选中的每道菜分开做。",
  Soup: "Soup",
  "Guests may skip this part": "这一组客人可以不选",
  "Add dishes to the menu first.": "请先把菜加到菜单上。",
  "Dishes in {part}": "{part}里的菜",
  "Remove {part}": "删除{part}",
  "Remove part": "删除这一组",
  "Add part": "加一组",
  "Each part needs a name and at least as many dishes as guests choose.":
    "每组要有名字，菜的数量不能少于客人要选的数量。",
  "Save combo": "保存套餐",
  "Combo: {parts}": "套餐：{parts}",
  "{part} choose {count}": "{part}选 {count}",
  "A combo can only offer dishes on sale, not another combo. Choose its dishes again.":
    "套餐里只能放在售的菜，不能放另一个套餐。请重新选菜。",
  "A dish in a combo is no longer on sale. Edit the combo and choose its dishes again, then list it.":
    "套餐里有一道菜已经不卖了。请编辑套餐重新选菜，再上架。",
  "The combos could not be read. Read the menu again to edit or add combos.":
    "读不到套餐。请重新读取菜单，再编辑或新建套餐。",
  "Read again": "重新读取",
  "A dish in this combo has no allergens declared yet. Declare its allergens (Edit the dish), then save the combo.":
    "套餐里有一道菜还没申报过敏原。请先编辑这道菜申报过敏原，再保存套餐。",
  "A dish in this combo has a recipe. For now a combo offers dishes whose allergens staff declared; choose another dish.":
    "套餐里有一道菜用的是配方。目前套餐只能放由店员申报过敏原的菜，请换一道菜。",
  "Dishes in this combo": "套餐里的菜",
  "Mark {displayName} served": "{displayName}已上",
  "That dish is not done in the kitchen yet.": "这道菜厨房还没做好。",
  "Combo: {parts} · allergens by choice": "套餐：{parts} · 过敏原按所选菜",
  "Saving stopped part-way. What was saved stays; guests see nothing new. Save it again to finish, and tell the manager if it stops again.":
    "保存中途停了。已保存的部分保留，客人看不到任何变化。请再保存一次完成；如果还停，请告诉店长。",
  "{item} was saved only in part. Open it with Edit and save it again to finish it.":
    "{item}只保存了一部分。请点它的“编辑”，再保存一次完成。",
  "The allergen list changed while this was being checked. List the menu again.":
    "检查时过敏原清单有了变化。请再上架一次菜单。",
  "{item}: what it declares no longer matches the approved allergen list. Open the dish, check its allergens, save it, then list the menu again.":
    "{item}：它的声明和已批准的过敏原清单对不上了。请打开这道菜，核对过敏原并保存，再上架菜单。",
  "{item} has no allergen answers yet. Open the dish, answer each allergen, save it, then list the menu again.":
    "{item}还没有填写过敏原。请打开这道菜，逐项回答过敏原并保存，再上架菜单。",
  "There is nothing new to list.": "没有新的内容需要上架。",
  "Your role can't list this menu. Ask the owner to list it.":
    "你的角色不能上架这份菜单。请让店主来上架。",
  "This menu has no dishes ready to list yet. Add a dish, answer its allergens, then list the menu.":
    "这份菜单还没有可以上架的菜。请先添加菜品并回答过敏原，再上架菜单。",
  "The menu could not be listed this time. Try again in a minute; if it stops again, tell BOP support what time it happened.":
    "这次没能上架菜单。请过一分钟再试；如果还是不行，请告诉 BOP 支持发生的时间。",
  "Guests can't be shown {count}: {items}. They can still order everything else. Tell BOP support so it can be fixed.":
    "有 {count}客人看不到：{items}。其余菜品客人照常可点。请告诉 BOP 支持修复。",
  "a dish without a name": "一道没有名称的菜",
  "Store features": "门店功能",
  "Counter ordering": "柜台点单",
  "Take walk-up orders at the counter. Rounds staff enter for a table are not affected.":
    "在柜台给到店客人点单。店员替桌子下的轮次不受影响。",
  "Inventory and recipes": "库存与配方",
  "Stock items, receiving, counts, waste and recipes. Turned off, these pages are hidden; stock already recorded is kept, and sold out is still set in Item availability.":
    "库存品、收货、盘点、损耗和配方。关掉后这些页面不显示；已记录的库存保留，售完仍在“可售状态”里设置。",
  "Only the owner changes store features": "只有店主能改门店功能",
  "Store features could not be read. Check the connection and try again.":
    "读不到门店功能。请检查网络后重试。",
  "Reading store features…": "正在读取门店功能…",
  "Someone else changed these settings. The page now shows them; check and save again.":
    "有人刚改过这些设置。页面已显示最新的，请核对后再保存。",
  "Only the owner changes store features.": "只有店主能改门店功能。",
  "Not saved. Check the connection and try again.": "没有保存。请检查网络后重试。",
  "Choose what this store uses. A change takes effect at once for all staff.":
    "选择本店用哪些功能。改动对所有员工立即生效。",
  "Full-service restaurant": "正餐",
  "This store uses the full-service restaurant setup.": "本店使用正餐设置。",
  "The full-service restaurant setup is in use.": "已改用正餐设置。",
  "Use the full-service setup": "使用正餐设置",
  "What this store uses": "本店使用的功能",
  "Saved. Staff see the change the next time a page opens.": "已保存。员工下次打开页面时看到改动。",
  "Last changed": "上次修改",
  "Counter ordering is turned off for this store, so nothing was sent or charged. The owner can turn it back on in Store features.":
    "本店已关闭柜台点单，没有发送也没有扣款。店主可以在“门店功能”里重新打开。",
  "Already ordered as order {number}. Nothing new was charged. Open it in Orders.":
    "已下单：{number} 号单。这次没有新的扣款。请在“订单”中查看。",
  "These items are already in an order. Nothing new was charged. Open it in Orders.":
    "这些菜已经在一笔订单里。这次没有新的扣款。请在“订单”中查看。",
  "Pickup orders from guests": "客人自取下单",
  "Guests order ahead from the pickup QR code and collect at the counter. Turned off, a guest who scans it is told the store takes dine-in orders only.":
    "客人扫自取二维码提前下单，到柜台取餐。关掉后，扫码的客人会看到本店只做堂食。",
  "For a sit-down restaurant: turns off counter ordering, pickup orders from guests, inventory and recipes, and points for guests. You can turn any of them back on below.":
    "适合堂食正餐：关掉柜台点单、客人自取下单、库存与配方，以及客人积分。需要时可以在下面逐项重新打开。",
  "Guests will no longer be able to order pickup. Pickup orders already placed are still handed over on the Pickup page.":
    "客人将不能再下自取单。已经下的自取单仍在“取餐”页交付。",
  "Guests will no longer be able to order pickup, and the Pickup page will be hidden. Hand over any pickup orders still waiting first.":
    "客人将不能再下自取单，“取餐”页也会隐藏。请先交付还在等候的自取单。",
  "Turn off pickup": "关闭自取",
  "Keep pickup": "保留自取",
  "Checking the pickup orders still waiting…": "正在查看还在等候的自取单…",
  "The pickup queue could not be read, so it isn't known whether pickup orders are still waiting. Check the Pickup page.":
    "读不到取餐队列，不知道是否还有等候交付的自取单。请到“取餐”页查看。",
  "No pickup orders are waiting to be handed over.": "没有等候交付的自取单。",
  "1 pickup order is still waiting to be handed over.": "还有 1 张自取单等候交付。",
  "{count} pickup orders are still waiting to be handed over.": "还有 {count} 张自取单等候交付。",
  "At the table": "桌边服务",
  "Guests can call staff": "客人可以呼叫店员",
  "A guest at the table taps “Call staff” on their phone; the table shows it on Tables, with a sound.":
    "客人在手机上点“呼叫店员”，桌台页会显示并响铃。",
  "Servers can chase a dish": "服务员可以催菜",
  "On a table's order, “Chase” next to a dish not yet ready turns its kitchen ticket red with a sound, and counts the chases. A round can be chased once every 5 minutes.":
    "在桌子的订单里，没做好的菜旁边点“催菜”，厨房那张单会变红并响一声，并记下催了几次。同一轮 5 分钟内只能催一次。",
  "Save table settings": "保存桌边服务设置",
  "Guests and staff can add a tip": "客人和店员可以加小费",
  "At payment there are three percentages, No tip and Other amount. Nothing is chosen for the guest; the tip is worked out on the subtotal before tax.":
    "付款时有三个百分比、“不加小费”和“其他金额”。不替客人预选；小费按税前小计计算。",
  "No one is asked for a tip and none can be added. If your card machine asks for a tip, turn that off on the machine too.":
    "不再询问小费，也不能加小费。如果刷卡机会提示小费，请在刷卡机上也关掉。",
  "Tip percentages": "小费百分比",
  "Lowest tip percentage": "最低小费百分比",
  "Middle tip percentage": "中间小费百分比",
  "Highest tip percentage": "最高小费百分比",
  "Whole numbers from 1 to 50, lowest first.": "1 到 50 的整数，从低到高。",
  "Enter three different whole numbers from 1 to 50, lowest first.":
    "请输入三个不同的 1 到 50 的整数，从低到高。",
  "Saved. Guests and staff are offered these tips from now on.":
    "已保存。从现在起客人和店员看到的是这些小费选项。",
  "Saved. No one is asked for a tip from now on.": "已保存。从现在起不再询问小费。",
  "Save tips": "保存小费设置",
  "Ask how many guests when opening a table": "开台时问人数",
  "Guests starting tables": "客人自己开桌",
  "Save this setting": "保存这一项",
  "Guests can start a free table": "客人扫码就能开始用空桌",
  "A guest who scans a free table orders right away and pays each round on their phone. A finished table frees itself with no cleaning step: 20 minutes after the last activity if nobody ordered, 90 minutes if they did. The next party, or someone with a photo of the code, can also end a table quiet for 5 minutes with nothing owed, even if its guests are still sitting there. Nobody gets food without paying.":
    "客人扫空桌的码就能点餐，每一轮在手机上付款。吃完的桌子会自动空出，不用清理这一步：没点单的 20 分钟后，点过单的最后一次动作 90 分钟后。下一桌客人，或拿着桌码照片的人，也能结束一张安静了 5 分钟、什么都不欠的桌，即使客人还坐在那里。不付款拿不到东西。",
  "Finished dishes count as handed over: guests collect them at the counter by order number, and Home and Tables stop asking staff to serve them. A table staff mark “Being cleaned” stays closed to guests until staff clear it.":
    "做好的菜算作已交给客人：客人凭单号到柜台取餐，首页和桌台页不再提醒店员上菜。店员标为“清洁中”的桌，在店员解除之前客人不能开桌。",
  "Only for stores where guests pay each round first.": "只适用于客人每轮先付款的门店。",
  "Each paid round still waits for Accept on Orders.": "每一轮付款后还要在订单页接单。",
  "Each paid round still waits for Accept on Orders. Turn on “Send paid orders straight to the kitchen” if nobody watches Orders.":
    "每一轮付款后还要在订单页接单。如果没人看订单页，请打开“已付款的订单直接进厨房”。",
  "Saved. Guests can start free tables now.": "已保存。客人现在可以自己开始用空桌。",
  "Saved. New tables need staff to open them; tables already started finish as usual.":
    "已保存。新开桌需要店员操作；已经开始的桌子照常结束。",
  "Started by a guest": "客人扫码开的桌",
  "started by a guest": "客人扫码开的桌",
  "no order yet": "还没点单",
  "frees itself in {minutes} min": "{minutes} 分钟后自动空出",
  "frees itself shortly": "马上自动空出",
  "Hasn’t freed itself": "还没有自动空出",
  "open the table": "打开这张桌看看",
  "Table {table} frees itself shortly": "{table} 桌马上自动空出",
  "Table {table} frees itself in {minutes} min": "{table} 桌 {minutes} 分钟后自动空出",
  "{count} tables free themselves within 10 min": "{count} 张桌 10 分钟内自动空出",
  "New guests at free tables will be sent to staff. Only the owner can turn this back on.":
    "之后空桌的新客人会被请去找店员。只有店主能再打开。",
  "Keep on": "不关",
  "Turning off…": "正在关…",
  "Not saved. Check your connection and save again.": "没有保存。请检查网络后再保存一次。",
  "a new party ended the last visit": "新客人结束了上一桌",
  "When the guests have left, clean the table, then close it: its order is closed and the next guest can start it straight away.":
    "客人走后先把桌子收拾干净，再关台：订单随之关闭，下一位客人马上可以开始用这张桌。",
  "Table {table} is closed and free for the next guest.":
    "{table} 桌已关闭，下一位客人可以直接用。",
  "guests can start it now": "客人现在可以直接开始",
  "Guests can start free tables.": "客人可以自己开始用空桌。",
  "Many tables started by scanning · new guests are sent to staff for a few minutes":
    "扫码开桌太多 · 接下来几分钟新客人会被请去找店员",
  "New tables need staff to open them now.": "现在新开桌需要店员操作。",
  "Turn off guests starting tables first.": "请先关掉“客人自己开桌”。",
  "Saved. No tea charge is added from now on.": "已保存。从现在起不再加茶位。",
  "This wasn't saved. Check the connection and try again.": "没有保存，请检查网络后再试。",
  "Tea charge": "茶位费",
  "Choose the menu item charged per guest. When staff record how many guests sit at a table, that many are added to its bill; it is shown to guests as tea per person.":
    "选菜单里按人头收的那一项。店员记下一桌几位后，按人数加到这桌的账单上；客人看到的是“茶位 每位”。",
  "Tea is only added at tables that pay at the end. Tables that pay for each round are not charged tea automatically.":
    "茶位只自动加在吃完再付的桌上，每轮先付的桌不会自动加。",
  "Tea charge item": "茶位项目",
  "No tea charge": "不收茶位",
  "The item set before (no longer on the menu)": "之前设的项目（已不在菜单上）",
  "Save tea charge": "保存茶位设置",
  "Reading this table…": "正在读取这张桌…",
  "{item} for {count} instead of {guests} guests: {reason}":
    "{item}按 {count} 位收（人数 {guests}）：{reason}",
  "guest declined it": "客人不要",
  "Change {item} count": "修改{item}数量",
  "{item} to charge": "{item}收几位",
  "Guest declined it": "客人不要",
  "Save {item} count": "保存{item}数量",
  "Match {item} to the guests": "按人数调整{item}",
  "Per-head charge": "按人收费项目",
  "Match the per-head charge to the guests": "按人数调整按人收费",
  "Change the per-head count": "修改按人收费数量",
  "Save the per-head count": "保存按人收费数量",
  "Fewer guests than per-head charges on the bill: a manager takes the extra off (it is recorded who and why).":
    "人数比账单上的按人收费少：请店长把多的去掉（会记录是谁、为什么）。",
  "Someone else changed the per-head count on this table. It has been read again: check it.":
    "别人刚改过这桌的按人收费数量，已重新读取，请核对。",
  "This table is closed, so the per-head charge can't change.":
    "这张桌已经关闭，按人收费不能再改。",
  "This wasn't saved: your access doesn't allow it, or you have been signed out. Sign in again or ask a manager.":
    "没有保存：你的权限不能做这件事，或者已经退出登录。请重新登录，或找店长。",
  "{item} on the bill isn't confirmed: this device is offline. Match it once it's back.":
    "账单上的{item}未确认：这台设备已离线，恢复后请按人数调整。",
  "{item} on the bill isn't confirmed: the system is busy. Try again in a moment.":
    "账单上的{item}未确认：系统正忙，请稍后再试。",
  "child not charged": "小孩不收",
  "other reason": "其他原因",
  Why: "原因",
  "Child not charged": "小孩不收",
  "{item} on the bill: {charged} · guests: {expected}":
    "账单上的{item}：{charged} · 人数：{expected}",
  "Updating {item} on the bill for {count} guests…": "正在按 {count} 位客人更新账单上的{item}…",
  "{item} on the bill: {charged}": "账单上的{item}：{charged}",
  "Fewer guests than {item} on the bill: a manager takes the extra off (it is recorded who and why).":
    "人数比账单上的{item}少：请店长把多的去掉（会记录是谁、为什么）。",
  "Whether the kitchen prepares this dish could not be read.": "读不到这道菜是否经厨房。",
  "This wasn't saved. It has been read again: check it and try again.":
    "没有保存，已重新读取，请核对后再试。",
  "Not prepared by the kitchen": "不经厨房",
  "This dish does not appear on the kitchen board; it counts as served once ordered and never holds up checkout. For example bottled drinks or the tea charge.":
    "这道菜不进厨房看板，下单就算已上，不挡结账。比如瓶装饮料、茶位。",
  "The number of guests could not be read: this device is offline.": "读不到人数：这台设备已离线。",
  "The number of guests could not be read: the system is busy.": "读不到人数：系统正忙。",
  "Someone else changed the number of guests. It has been read again: check it.":
    "别人刚改过人数，已重新读取，请核对。",
  "This table is closed, so the number of guests can't change.": "这张桌已经关闭，人数不能再改。",
  "The number of guests wasn't saved: this device is offline. Save again.":
    "人数没有保存：这台设备已离线，请再保存一次。",
  "The number of guests wasn't saved: the system is busy. Save again.":
    "人数没有保存：系统正忙，请再保存一次。",
  "Guests at this table": "这桌的人数",
  "Your access doesn't allow this. Ask a manager.": "你的权限不能做这件事，请找店长。",
  "How many guests at table {table}?": "{table} 桌几位？",
  "Number of guests": "人数",
  "1 guest": "1 位",
  "{count} guests": "{count} 位",
  "Staff enter the number of guests when they open a table, and can change it later on the table.":
    "店员开台时输入人数，之后可以在这张桌上修改。",
  "Guests will no longer be able to order pickup. The Pickup page stays until the pickup orders still waiting are handed over, then it is hidden.":
    "客人将不能再下自取单。还在等候的自取单交付完之前，取餐页会保留，之后隐藏。",
  "Tips are turned off for this store, so nothing was sent or charged. Send it again with no tip.":
    "本店已关掉小费，所以什么都没有发送或收款。请不加小费重新发送。",
  "The store's tip choices just changed, so nothing was sent or charged. Choose the tip again and send.":
    "本店的小费选项刚刚变了，所以什么都没有发送或收款。请重新选择小费后发送。",
  "Tips are turned off for this store, so nothing was recorded. The bill has been read again: take the payment with no tip.":
    "本店已关掉小费，所以没有记录这笔付款。账单已重新读取：请不加小费收款。",
  "The store's tip choices just changed, so nothing was recorded. The bill has been read again: choose the tip again.":
    "本店的小费选项刚刚变了，所以没有记录这笔付款。账单已重新读取：请重新选择小费。",
  "The kitchen was told to hurry {displayName}.": "已通知厨房加快做{displayName}。",
  "This round was chased a moment ago. You can chase it again at {time}.":
    "这一轮刚催过，{time} 后可以再催。",
  "The kitchen is no longer making that dish. Check whether it is ready to serve.":
    "厨房已经不在做这道菜了，请看看是否已经可以上菜。",
  "Chasing a dish is turned off for this store.": "本店没有打开催菜。",
  "The kitchen was not told. Your access may have changed.": "没有通知到厨房，你的权限可能已改变。",
  "Chased once": "催过 1 次",
  "Chased {count} times": "催过 {count} 次",
  "Chase {displayName} with the kitchen": "向厨房催{displayName}",
  Chase: "催菜",
  "Chased by the server": "服务员催过",
  "Pickup is turned off for guests. No pickup orders are waiting.":
    "客人自取已关闭。没有等候交付的自取单。",
  "Pickup is turned off for guests. 1 order is still to hand over.":
    "客人自取已关闭。还有 1 单等候交付。",
  "Pickup is turned off for guests. {count} orders are still to hand over.":
    "客人自取已关闭。还有 {count} 单等候交付。",
  "Guests at this table have items in their shared cart that haven't been sent{value}. Add them to this round, or ask the guests to send or remove them on their phone.":
    "这桌客人的共用购物车里还有没送出的菜{value}。可以把它们加进这一轮，或者请客人在手机上送出或删除。",
  "Guests at this table have items in their shared cart that haven't been sent{value}, and guests can no longer send them after last orders. Add them to this round to order them.":
    "这桌客人的共用购物车里还有没送出的菜{value}，过了最后点单时间客人已经不能自己送出。把它们加进这一轮即可下单。",
  "Add them to this round": "加进这一轮",
  "{name} has only {count} left. Ask the guests to lower it on their phone, then send again. Nothing was sent or charged.":
    "{name}只剩 {count} 份。请客人在手机上减少数量后再送出。没有送出，也没有收费。",
  "{name} has none left. Ask the guests to remove it on their phone, or mark it sold out, then send again. Nothing was sent or charged.":
    "{name}已经没有了。请客人在手机上删掉它，或者把它标为售罄，再送出。没有送出，也没有收费。",
  "Guests at this table have items in their shared cart that haven't been sent. {names} can't be served now. Remove it from their order, or ask the guests to change their order on their phone.":
    "这桌客人的共用购物车里还有没送出的菜。{names}现在不供应。可以把它从他们的点单里删掉，或者请客人在手机上修改。",
  "Guests at this table have items in their shared cart that haven't been sent. {names} can't be served now, and guests can no longer send after last orders. Remove it from their order to send this round.":
    "这桌客人的共用购物车里还有没送出的菜。{names}现在不供应，过了最后点单时间客人已经不能自己送出。把它从他们的点单里删掉，就能送出这一轮。",
  "Guests at this table have items in their shared cart that haven't been sent. {names} can't be served now. Remove them from their order, or ask the guests to change their order on their phone.":
    "这桌客人的共用购物车里还有没送出的菜。{names}现在不供应。可以把它们从他们的点单里删掉，或者请客人在手机上修改。",
  "Guests at this table have items in their shared cart that haven't been sent. {names} can't be served now, and guests can no longer send after last orders. Remove them from their order to send this round.":
    "这桌客人的共用购物车里还有没送出的菜。{names}现在不供应，过了最后点单时间客人已经不能自己送出。把它们从他们的点单里删掉，就能送出这一轮。",
  "{name}'s choices changed on the menu. Remove it, add it again with the new choices, then send. Nothing was sent or charged.":
    "{name}的可选项在菜单上改了。请删掉后按新的选项重新加，再送出。没有送出，也没有收费。",
  "Sold out or off the menu now": "现在不供应",
  "Choices changed on the menu": "可选项已变，需要重新选",
  "Only {count} left": "只剩 {count} 份",
  "None left": "已经没有了",
  "Guests' items not sent yet": "客人还没送出的菜",
  "{quantity} × {name}": "{quantity} × {name}",
  "Remove {names} and send this round": "删掉{names}，送出这一轮",
  "Remove {names} and add the rest to this round": "删掉{names}，其余加进这一轮",
  "Tell the guests: {names} isn't available now, so it was taken off their order.":
    "请告诉客人：{names}现在不供应，已从他们的点单里删掉。",
  "Tell the guests: {names} aren't available now, so they were taken off their order.":
    "请告诉客人：{names}现在不供应，已从他们的点单里删掉。",
  "A charge, no stock ingredients": "收费项目，不用库存原料",
  "Declared a charge that uses no stock ingredients (such as tea): it never counts or deducts stock, and guests see no allergens for it.":
    "已声明为不用库存原料的收费项目（如茶位）：不计库存、不扣库存，客人看到的过敏原为无。",
  "This dish was already declared the other way (its allergens, or a charge with no stock ingredients). That record stays; ask BOP support to change it.":
    "这道菜之前已按另一种方式声明（声明过敏原，或不用库存原料的收费项目）。该记录保留不变；如需更改，请联系 BOP 支持。",
  "This item has a recipe that uses stock, so it can't be the tea charge. Choose an item declared on the menu as a charge with no stock ingredients.":
    "这一项的配方会扣库存，不能作为茶位。请选在菜单里声明为不用库存原料的收费项目。",
  "This item can't be the tea now: it must be on the listed menu, shown at this store, with its price here. Check it on the menu, then choose it here.":
    "这一项现在不能作为茶位：它必须在已上架的菜单上、对本店显示，并且在本店有价格。请先在菜单里检查，再回到这里选择。",
  "{item} — hidden from this store on the menu; show it to choose it":
    "{item}——在菜单里对本店隐藏了，取消隐藏后才能选",
  "{item} — no price at this store": "{item}——本店没有价格",
  "What it is": "它是什么",
  "A dish: declare its allergens": "菜品：声明过敏原",
  "Cancelled unpaid rounds · not charged": "已取消的未付款轮次 · 不收费",
  "Moved from table {table}": "由 {table} 桌换来",
  "Merged from table {table}": "由 {table} 桌并入",
  "Table {table} · rounds {rounds}": "{table} 号桌 · 第 {rounds} 轮",
  "Each table that was merged pays its own rounds; move a round to another part if needed.":
    "并在一起的每桌各付自己的轮次；需要时可以把某一轮挪到别的份。",
  "The table's whole bill": "整桌账单",
  "The table's whole bill could not be read.": "读不到整桌账单。",
  "Reading the whole bill…": "正在读取整桌账单…",
  "Whole bill, before tax": "整桌税前",
  "Whole bill": "整桌合计",
  "this table pays for each round": "这桌每轮先付",
  "this table is checking out": "这桌正在结账",
  "something on this table's bill was paid or split": "这桌账单已有付款或已分单",
  "no party": "没有客人",
  "pays for each round": "每轮先付",
  "checking out": "正在结账",
  // b63 (F32): a table whose bill is paid in full, as its list row says it.
  paid: "已付清",
  "paid or split already": "已有付款或已分单",
  "hasn't ordered yet (merge it into this table instead)": "还没点单（请把那桌并到这桌）",
  "Merged into table {table}: {count} guests. Phones from table {from} scan the code on table {table} to keep ordering; table {from} is marked for cleaning.":
    "已并到 {table} 桌：共 {count} 位。{from} 桌的手机请扫 {table} 桌的桌台二维码继续点餐；{from} 桌已标为待清洁。",
  // b63 (T14): with no party size known, no head count is said.
  "Merged into table {table}. Phones from table {from} scan the code on table {table} to keep ordering; table {from} is marked for cleaning.":
    "已并到 {table} 桌。{from} 桌的手机请扫 {table} 桌的桌台二维码继续点餐；{from} 桌已标为待清洁。",
  // b63 review (T14): one party counted, the other never: the sum isn't said.
  "Only one of the two parties was counted: set how many guests are at table {table} under Manage this table.":
    "两桌只有一桌记了人数：请在“管理这张桌”里填写 {table} 桌现在共几位。",
  "Something on one of the bills was paid or split. Those tables can't be merged.":
    "其中一桌的账单已有付款或已分单，不能并桌。",
  "That table hasn't ordered yet. Merge that table into this one instead.":
    "那桌还没点单。请把那桌并到这桌。",
  "This table's guests have dishes in their cart they haven't sent. Ask them to send or clear the cart first.":
    "这桌客人的购物车里还有没送出的菜。请客人先送出或清空购物车。",
  "Together the parties would be more than 99 guests.": "两桌合起来会超过 99 位。",
  "Only tables that pay at the end can be merged.": "只有吃完再付的桌才能并桌。",
  "Table {table} is paying the bill, so this party can't be merged into it.":
    "{table} 桌正在结账，不能把这桌客人并过去。",
  "You're signed in at {store} now, so table {table} at {previous} isn't shown here.":
    "现在登录的是{store}，所以这里不显示{previous}的 {table} 桌。",
  "Table {table} isn't on the floor for this sign-in (it was removed, or this sign-in can't see it). Choose a table from the list.":
    "这次登录看不到 {table} 桌（可能已删除，或这次登录没有权限看）。请从列表里选一桌。",
  "Still signed out on this screen. Sign in again to keep working.":
    "这台设备仍未登录。请重新登录后继续工作。",
  "The sign-in couldn't be checked just now. Check again in a moment.":
    "暂时无法检查登录状态，请稍后再检查。",
  "One of the tables is checking out. Merge before checking out.":
    "其中一桌正在结账。请在结账前并桌。",
  "The merge wasn't confirmed: this device is offline. Retry.":
    "并桌没有确认：这台设备已离线，请重试。",
  "The merge wasn't confirmed: the system is busy. Retry.": "并桌没有确认：系统正忙，请重试。",
  "Merge this party into another table": "把这桌客人并到另一桌",
  "Merging isn't available: {reason}.": "现在不能并桌：{reason}。",
  "Merge into…": "并到…",
  "Merging…": "正在并桌…",
  Merge: "并桌",
  "Merge into table {table}": "并到 {table} 桌",
  "From table {table}": "由 {table} 桌并入",
  "has a party (two parties can't share a table)": "有客人（不能两桌合用一张桌）",
  "being cleaned": "待清洁",
  "not in use": "暂停使用",
  "no table QR code": "没有桌台二维码",
  "Moved to table {table}. Guests' phones move with the party, so nobody needs to scan again; table {from} is marked for cleaning.":
    "已换到 {table} 桌。客人的手机会跟着这桌一起换过去，不用重新扫码；{from} 桌已标为待清洁。",
  "That table has a party now. Two parties can't share a table; choose a free one.":
    "那张桌现在有客人。不能两桌合用一张桌，请选一张空桌。",
  "That table is not free to use now (being cleaned or not in use).":
    "那张桌现在不能用（待清洁或暂停使用）。",
  "That table has no table QR code guests can scan. Choose another table.":
    "那张桌没有客人能扫的桌台二维码。请换一张桌。",
  "That table seats fewer guests than this party. Choose a bigger table.":
    "那张桌坐不下这桌客人。请换一张大一点的桌。",
  "This table is checking out, so it stays where it is.": "这桌正在结账，不能换桌。",
  "The tables changed meanwhile. They are read again: check and retry.":
    "桌台刚有变化，已重新读取：请检查后再试。",
  "Move this party to another table": "把这桌客人换到另一张桌",
  "Move to…": "换到…",
  "Choose a table": "选择一张桌",
  "{table} · seats {count}": "{table} · {count} 座",
  "{table} — {reason}": "{table}——{reason}",
  "Moving…": "正在换桌…",
  Move: "换桌",
  "Move to table {table}": "换到 {table} 桌",
  "The dish's kitchen section could not be read.": "读不到这道菜的档口。",
  "No kitchen sections yet. Name them on Store features to show one section per kitchen screen.":
    "还没有档口。请在“门店功能”里添加档口，厨房屏就可以只显示一个档口。",
  "Kitchen section": "档口",
  "Nothing in {item} changed; there is nothing new to list.": "{item}没有改动，不需要重新上架。",
  "No section": "未分档口",
  "All sections": "全部档口",
  "Showing {section}.": "正在显示{section}。",
  "No orders wait in other sections.": "其他档口没有待做的单。",
  "Other sections: {list}.": "其他档口：{list}。",
  "{section} {count} orders": "{section} {count} 单",
  "{section} 1 order": "{section} 1 单",
  "The kitchen sections could not be read.": "读不到档口。",
  "Saved. Give each dish its section on the menu.": "已保存。请在菜单里给每道菜选档口。",
  "Someone else changed the sections. They are read again: check and save again.":
    "有人刚改了档口，已重新读取：请检查后再保存。",
  "Kitchen sections": "档口",
  "Name the sections of your kitchen (for example wok, steamer, roast). Give each dish its section on the menu; a kitchen screen can then show one section, and says how many orders wait in the others.":
    "给厨房的档口起名（例如 炒锅、蒸柜、烧腊）。在菜单里给每道菜选档口；厨房屏就可以只显示一个档口，并显示其他档口还有几单。",
  "Section {number} name": "第 {number} 个档口的名字",
  "Remove {section}": "删除{section}",
  "this section": "这个档口",
  "New section name": "新档口的名字",
  "Each section needs its own name of up to 24 characters.":
    "每个档口要有不重复的名字，最多 24 个字。",
  "Save sections": "保存档口",
  "This item has no Brand price yet.": "这道菜还没有品牌价格。",
  "That price is not valid.": "这个价格无效。",
  "The price changed since you opened the page. Check the price now shown and confirm again.":
    "打开页面后价格已被改过。请看现在显示的价格，再确认一次。",
  "This Store has no prices yet. The Brand Owner lists the menu first.":
    "本店还没有价格。请品牌店主先上架菜单。",
  "At a Brand with one Store, change prices on the menu page.":
    "品牌只有一家店时，请在菜单页改价格。",
  "Some items this Store sells have no price.": "本店在卖的菜有的还没有价格。",
  "Prices are unavailable right now. Nothing was changed.": "现在读不到价格，什么都没有改。",
  "{item} now costs {price} at this Store.": "{item}在本店现在卖 {price}。",
  "This Store's price; Brand price {price}": "本店价格；品牌价格 {price}",
  "Change the price of {item} at this Store": "改{item}在本店的价格",
  "Change price": "改价格",
  "Enter a price such as 7.25.": "请输入价格，例如 7.25。",
  "New price for {item} at this Store": "{item}在本店的新价格",
  "Use the Brand price ({price})": "用品牌价格（{price}）",
  "Confirm the price": "确认价格",
  "Change {item} at this Store from {old} to {new}? Guests here see it at once.":
    "把{item}在本店的价格从 {old} 改成 {new}？本店顾客马上看到。",
  Continue: "继续",
  "Guests at this Store do not see this menu yet": "本店顾客还看不到这份菜单",
  "Serve it here, then list it: guests at this Store see the Brand's dishes at this Store's prices. Check this Store's tax setup first.":
    "先加到本店，再上架：本店顾客就能按本店价格看到品牌的菜。请先检查本店的税务设置。",
  "This Store is added to the menu. List it to show it to guests here.":
    "本店已加入菜单。上架后本店顾客就能看到。",
  "Serve the menu here": "在本店使用这份菜单",
  "The Brand Owner adds this Store to the menu.": "由品牌店主把本店加入菜单。",
  "This Brand has more than one store, so the Brand Owner lists menu changes. Your changes are saved for them to list.":
    "这个品牌有多家店，菜单改动由品牌店主上架。你的改动已保存，等他上架。",
  "Change this Store's prices": "改本店价格",
  "No stock has been received at this store yet. Record its first delivery and guests can order it.":
    "本店还没有收过货。记下第一次到货后，顾客就能点这道菜。",
  "Kitchen setup is unavailable": "厨房设置暂时不可用",
  "We can't show the kitchen setup right now. Nothing was changed.":
    "暂时无法显示厨房设置。没有做任何更改。",
  "Loading the kitchen…": "正在加载厨房…",
  "Guests can't order at this Store until its kitchen is set up: an order here would be paid and never reach a kitchen.":
    "本店厨房设置好之前，顾客无法下单：否则订单付了款，却到不了厨房。",
  "One kitchen line takes every dish and shows them on this Store's Kitchen screen. You can divide dishes by kitchen section afterwards.":
    "所有菜都送到本店的厨房屏。之后可以按档口分菜。",
  "Set up one kitchen line for all dishes": "让所有菜都送到厨房",
  "The kitchen is set up. New orders go to it from now on.":
    "厨房已设置好。从现在起新订单都会进厨房。",
  "One kitchen line takes this Store's dishes, since": "本店的菜都送到厨房，开始于",
  "Every dish with a recipe can reach the kitchen.": "所有有配方的菜品都能进厨房。",
  "These dishes can't reach the kitchen: their recipes need something this kitchen isn't set up for. An order for one would be paid and not reach the kitchen.":
    "这些菜进不了厨房：配方需要的条件这个厨房没有设置。点这些菜的订单付了款也到不了厨房。",
  "Let the kitchen take these dishes": "让厨房接收这些菜",
  "The kitchen now takes these dishes, for orders from now on.":
    "厨房现在接收这些菜，从现在起的订单生效。",
  "A change applies to orders confirmed from now on. Orders already confirmed keep what they got.":
    "更改只对从现在起确认的订单生效。已确认的订单不受影响。",
  "If a paid order doesn't appear on the Kitchen screen during service: make it from the Orders page, or cancel and refund it there. Then fix the dish here.":
    "营业中如果已付款的订单没有出现在厨房屏上：照订单页制作，或在订单页取消并退款。然后回到这里修好这道菜。",
  "Someone else changed this kitchen just now. Here is what it is now.":
    "刚才有人改了这个厨房，下面是最新情况。",
  "We couldn't confirm that went through. Check your connection and try again.":
    "无法确认是否成功。请检查网络后重试。",
  "Set up the kitchen": "去设置厨房",
  "one of this menu's Stores": "这份菜单的某家门店",
  "A Store this menu serves can't send its orders to a kitchen yet. Set up its kitchen in Store setup, then list this menu again.":
    "这份菜单覆盖的某家门店还不能把订单送进厨房。请在门店设置里设置好厨房，再上架这份菜单。",
  "The kitchen at {store} is not set up, so its orders could not reach a kitchen and guests can't order there yet. Set it up in that Store's Store setup, then list this menu again.":
    "{store}的厨房还没设置，订单到不了厨房，顾客暂时不能在那里下单。请在该店的门店设置里设置好，再上架这份菜单。",
  "{item} can't go to the kitchen at {store}: its recipe needs something that kitchen isn't set up for. Fix it under Kitchen in that Store's Store setup, then list this menu again.":
    "{item}进不了{store}的厨房：配方需要的条件那个厨房没有设置。请到该店门店设置的“厨房”里修好，再上架这份菜单。",
  "Tips are off in this Store's published Store setup, so no one is asked for a tip, whatever is set here. To offer tips, turn Tip on in Store setup and publish it.":
    "本店已发布的门店设置里小费是关闭的，所以不管这里怎么设，都不会要求任何人给小费。要收小费，请在门店设置里打开小费并发布。",
  "Off: once published, guests and staff are not asked for a tip at this Store. On: tips are offered; the percentages are under Store features.":
    "关闭：发布后，本店顾客和员工都不会被要求给小费。打开：提供小费，百分比在门店功能里设置。",
  "The kitchen isn't set up": "厨房还没设置",
  "Guests and staff can't place orders at this Store until it is.":
    "设置好之前，本店顾客和员工都不能下单。",
  "Looked at your Store's details and recent orders": "查看了你门店的设置和最近的订单",
  "Set up your kitchen": "设置了你的厨房",
  "Changed whether guests can order pickup": "更改了顾客能否下取餐单",
  "Changed a setting": "更改了一项设置",
  "Tried something that was refused; nothing changed": "尝试的操作被拒绝，没有任何更改",
  "That didn't go through. Nothing changed. Try again.": "操作没有成功，没有任何更改。请重试。",
  "Platform support": "平台支持",
  "We can't show this right now. Nothing was changed.": "暂时无法显示，没有做任何更改。",
  "Platform support can look at your Store's settings and recent orders to help you, without asking each time. Guest contact details stay hidden from them, and every look is listed below.":
    "平台支持可以查看你门店的设置和最近的订单来帮你，不用每次询问。顾客的联系方式对他们是遮住的，每次查看都会列在下面。",
  "TEST ONLY: the real wording of this in your service agreement isn't written yet.":
    "仅供测试：服务协议里的正式措辞还没有写好。",
  "Platform support can't change your settings.": "平台支持不能更改你的设置。",
  "Platform support can change your settings until you turn this off.":
    "平台支持可以更改你的设置，直到你关闭为止。",
  "Platform support can change your settings until": "平台支持可以更改你的设置，截止到",
  "Platform support can change your settings.": "平台支持可以更改你的设置了。",
  "Let platform support change my settings for the next hour":
    "允许平台支持在接下来一小时内帮我改设置",
  "Let platform support change my settings until I turn it off":
    "允许平台支持帮我改设置，直到我关闭",
  "Allowed for one hour. It ends by itself.": "已允许一小时，到时自动结束。",
  "Platform support can't change anything now.": "平台支持现在不能更改任何内容。",
  "Turn off now": "立即关闭",
  "Whatever you allow here, support can never take payment, refund, comp, discount or void, or change staff, roles or payment accounts. Those stay yours, and you can do everything here without support.":
    "无论你在这里允许什么，平台支持都不能收款、退款、免单、折让或作废，也不能更改员工、角色或收款账户。这些只能由你来做；没有平台支持，你也能完成所有操作。",
  "Support access log": "支持访问记录",
  "Platform support hasn't opened your Store yet.": "平台支持还没有打开过你的门店。",
  When: "时间",
  Who: "人员",
  "This page is for platform support staff. Sign in with a support account.":
    "此页面供平台支持人员使用。请用支持账号登录。",
  "This page can't be reached right now. Owners can still do everything themselves in their Store setup.":
    "此页面暂时无法访问。店主仍可在门店设置里自己完成所有操作。",
  "We can't open this Store right now. Try again in a moment.": "暂时打不开这家门店，请稍后再试。",
  "The Owner hasn't allowed changes right now. Ask them to allow it in their Store setup.":
    "店主目前没有允许更改。请让店主在门店设置里允许。",
  "Only the Owner can do this. Guide them through it on their own screen.":
    "只有店主能做这项操作。请指导店主在自己的屏幕上完成。",
  "That didn't go through. Open the Store again and retry.": "操作没有成功。请重新打开门店再试。",
  "Signed in as {name}. Everything you open is listed for that Store's Owner.":
    "当前登录：{name}。你打开的内容都会列给该店店主看。",
  "Choose a Store": "选择门店",
  Merchants: "商家",
  "Getting ready to open": "开店清单",
  "Guests can order once these are done.": "完成这些，客人就能下单。",
  "Store name and address guests see": "客人看到的店名和地址",
  "Kitchen line": "厨房",
  "Store setup published: hours, tax and payment": "发布门店设置：营业时间、税和付款",
  "Allergen list approved": "批准过敏原清单",
  "Menu listed": "上架菜单",
  "A table with its code": "一张有桌码的桌台",
  "Do this next": "下一步做这个",
  "Set this up": "去设置",
  "Open {store}": "打开{store}",
  "Store details and settings": "门店信息和设置",
  "Waiting for BOP support to set your tax rates": "在等 BOP 支持设置税率",
  "Waiting for BOP support to set your tax rates.": "在等 BOP 支持设置您的税率。",
  "your store's details": "门店信息",
  "your receipt details": "收据信息",
  "the kitchen line": "厨房",
  tips: "小费",
  "your hours and order types": "营业时间和点餐方式",
  "approving on your own": "自行批准",
  "the ways to pay": "付款方式",
  "the receipt": "收据",
  "the allergen list": "过敏原清单",
  "the store setup": "门店设置",
  "{items} and {last}": "{items}和{last}",
  "Choose dine-in, pickup or both.": "请选择堂食、自取或两者都选。",
  "Choose at least one day you open.": "请至少选一天营业。",
  "Enter when you open and close.": "请填写开门和打烊时间。",
  "Opening and closing can't be the same time.": "开门和打烊不能是同一时间。",
  "The two opening periods overlap.": "两段营业时间有重叠。",
  "Enter last orders as whole minutes, from 0 to 1,440.": "最后点单请填整数分钟，0 到 1,440。",
  "Enter preparation time as whole minutes, from 0 to 1,440.": "备餐时间请填整数分钟，0 到 1,440。",
  "Every day: {hours}": "每天：{hours}",
  "{from} to {to}": "{from}至{to}",
  "{days}: {hours}": "{days}：{hours}",
  "card on the guest's phone": "客人手机刷卡",
  "card on your card machine": "刷卡机刷卡",
  "Interac on your card machine": "刷卡机 Interac",
  "Service charge and delivery fee: off.": "服务费和外送费：关。",
  "Service charge and delivery fee: on, as you set them in the step-by-step settings.":
    "服务费和外送费：开，按您在分步设置里的选择。",
  "Service charge: on, as you set it in the step-by-step settings. Delivery fee: off.":
    "服务费：开，按您在分步设置里的选择。外送费：关。",
  "Delivery fee: on, as you set it in the step-by-step settings. Service charge: off.":
    "外送费：开，按您在分步设置里的选择。服务费：关。",
  "Order types": "点餐方式",
  "Opening hours": "营业时间",
  "Last orders {cutoff} minutes before closing. Preparation {lead} minutes.":
    "打烊前 {cutoff} 分钟最后点单。备餐 {lead} 分钟。",
  Time: "时间",
  "Times are in {timeZone}. The business day starts at {start}.":
    "时间按{timeZone}。营业日从 {start} 开始。",
  Holidays: "节假日",
  "None yet. You add them later in Hours & ordering.": "暂无。以后在“营业时间与点单”里添加。",
  "{count} special dates, as saved.": "{count} 个特殊日期，按已保存的。",
  "Offered at {low}%, {mid}% and {high}% or another amount. Nothing is chosen for the guest, and No tip is always there.":
    "提供 {low}%、{mid}%、{high}% 或其他金额。不替客人预选，始终可以选“不加小费”。",
  "Not offered.": "不提供。",
  Charges: "收费",
  "Tax rates": "税率",
  "Set by BOP support for your province.": "由 BOP 支持按您所在省份设置。",
  Receipts: "收据",
  "The standard receipt, in {language}. A tax or legal professional has not checked it.":
    "标准收据，{language}。尚未经税务或法律专业人士审核。",
  "Ways to pay": "付款方式",
  "{ways}. Card payments also need your payment account.": "{ways}。刷卡收款还需要您的支付账户。",
  "Pickup orders": "自取订单",
  "Up to 20 orders an hour. Ask BOP support to change it.":
    "每小时最多 20 单。如需更改，请联系 BOP 支持。",
  "Your brand owner approves this list.": "这份清单由品牌负责人批准。",
  "Already approved.": "已批准。",
  "Takes effect": "生效",
  "As soon as it is published, with no end date.": "发布后立即生效，没有结束日期。",
  Opens: "开门",
  "Opens again": "再次开门",
  Closes: "打烊",
  "Closes again": "再次打烊",
  "Closes the next day": "次日打烊",
  "second opening period": "第二段营业时间",
  "Add a second opening period": "加第二段营业时间",
  "The same hours every day I open": "每个营业日时间相同",
  "Different hours by day": "每天时间不同",
  "Days you open": "营业日",
  "What was done stays. Press Continue, here or on another device; nothing is done twice.":
    "已完成的部分会保留。请按“继续”，在这里或其他设备上都可以，不会重复执行。",
  "Your check is more than 15 minutes old. Press Continue and enter a new code.":
    "您的验证已超过 15 分钟。请按“继续”并输入新的验证码。",
  "Enter the store's phone number, then press the button again.": "请填写门店电话，再按一次按钮。",
  "Answer the opening hours and order types, then press the button again.":
    "请先回答营业时间和点餐方式，再按一次按钮。",
  "Someone else started publishing this and has not sent it yet. They open this page and press the button to carry on.":
    "另一个人已开始发布但还没有送审。请对方打开这个页面并按按钮继续。",
  "Someone else's change to this store is still waiting. It has to be approved or declined first; see All settings, step by step.":
    "另一个人对门店的修改还在等待。需要先批准或驳回，请看“所有设置（分步）”。",
  "BOP support has to set up the allergen list for your country first.":
    "需要 BOP 支持先设置您所在国家的过敏原清单。",
  "Only the brand owner can approve these alone. Ask them to open this page.":
    "只有品牌负责人才能自行批准这些。请让对方打开这个页面。",
  "{step} can't be published yet: {checks}. {carryOn}": "{step}还不能发布：{checks}。{carryOn}",
  "{step} can't be published yet.": "{step}还不能发布。",
  "Waiting for BOP support: your tax rates are not in force. Tell BOP support, and come back here once they have set them; what you entered stays.":
    "正在等待 BOP 支持：您的税率还没有生效。请联系 BOP 支持，等他们设置好后再回到这里；您填写的内容都会保留。",
  "Waiting for BOP support: they have not approved this store to open yet. Tell BOP support, and come back here once they have; what you entered stays.":
    "正在等待 BOP 支持：他们还没有批准这家店开业。请联系 BOP 支持，等他们批准后再回到这里；您填写的内容都会保留。",
  "The opening hours need another look: each day you open needs its times, for an order type you offer. Fix them above, then press the button again.":
    "营业时间需要再检查：每个营业日都要填写时间，并且只能用于本店提供的点餐方式。请在上面修改后再按一次按钮。",
  "A charge set under All settings, step by step is for an order type this store does not offer. Turn it off there, or offer that order type here, then press the button again.":
    "在“所有设置（分步）”里设置的某项收费，用于本店不提供的点餐方式。请在那里关闭它，或在这里开通该点餐方式，然后再按一次按钮。",
  "One of this store's settings does not match how BOP support set the store up. Tell BOP support what time this happened; what you entered stays.":
    "本店有一项设置和 BOP 支持开店时的设置不一致。请把发生的时间告诉 BOP 支持；您填写的内容都会保留。",
  "your tax rates are not in force": "税率还没有生效",
  "BOP support has not approved this store to open": "BOP 支持还没有批准这家店开业",
  "the opening hours need another look": "营业时间需要再检查",
  "a setting differs from the live store": "有一项设置和在营门店不同",
  "We couldn't confirm {step}. {carryOn}": "无法确认{step}的结果。{carryOn}",
  "This stopped at {step}. {carryOn}": "停在了{step}。{carryOn}",
  "Enter the store's phone number.": "请填写门店电话。",
  "Loading your store…": "正在读取门店信息…",
  "This didn't load. Try again.": "没有读取成功。请重试。",
  "If it still doesn't load, tell BOP support: they may need to renew this store's approval to open.":
    "如果还是读取不了，请告诉 BOP 支持：可能需要他们续期这家店的开业许可。",
  "Waiting for {people} to approve {what}. They open Store setup and press Approve.":
    "在等{people}批准{what}。请对方打开门店设置并按“批准”。",
  "Working on {step}…": "正在处理{step}…",
  "Something changed since you checked this list. Read it again and tick the box.":
    "您核对之后有内容变了。请再看一遍并重新勾选。",
  "Open your store": "开店",
  "Waiting for you: {what}.": "等您处理：{what}。",
  "These were sent for your approval. Check them; pressing Approve records it as approved by you.":
    "这些内容已送交您批准。请核对；按“批准”后记录为由您批准。",
  "Something changed since you read this. Read it again, then press the button.":
    "您看过之后有内容变了。请再看一遍，然后按按钮。",
  "Change the answers": "修改回答",
  "Change my answers": "修改我的回答",
  "Change what needs changing, then save. Whoever approves it sees the new answers.":
    "改好要改的内容后保存。批准的人会看到新的回答。",
  "Save my changes": "保存我的修改",
  "Keep what was sent": "保留已送审的内容",
  "Send it back": "退回",
  "Send it back now": "确认退回",
  "Send this back? It stays in the history and can't be approved or published. The answers then open here, to change and send again.":
    "要退回吗？它会留在历史记录里，不能再批准或发布。回答会在这里重新打开，改好后再次送审。",
  "This wasn't sent back. Try again.": "没有退回成功。请重试。",
  "This was sent back. Change what needs changing and send it again.":
    "这份内容被退回了。改好要改的内容后再次送审。",
  "What was sent earlier ran out: it has to be approved and published within 14 days. Check these and press the button to send it again.":
    "之前送审的内容已过期：必须在 14 天内批准并发布。请核对这些回答，然后按按钮再次送审。",
  "Someone sent {what} for your approval. Answer these first; you can then approve it on this page.":
    "有人把{what}送交您批准。请先回答这些问题，之后就能在这一页批准。",
  "Someone else recorded this list. It is waiting for your approval on Allergens.":
    "这份清单由别人记录，正在“过敏原”页等您批准。",
  "You approve this list on Allergens, after your store setup is published.":
    "门店设置发布后，您在“过敏原”页批准这份清单。",
  "{people} approves this list.": "这份清单由{people}批准。",
  "This is a test list based on Health Canada's priority allergens. Check it against current Health Canada guidance before real customers rely on it.":
    "这是一份测试清单，依据加拿大卫生部的重点过敏原。在真实顾客依赖它之前，请对照加拿大卫生部的最新指引核对。",
  "The allergen list is waiting for {people}. They approve it on Allergens.":
    "过敏原清单在等{people}批准。对方在“过敏原”页批准。",
  "The allergen list is waiting for your approval.": "过敏原清单在等您批准。",
  "Approve it on Allergens": "到“过敏原”页批准",
  "Open Allergens": "打开“过敏原”页",
  "Only you hold allergen list approval, so it does not go to anyone with this. You approve it after your store setup is published.":
    "过敏原清单只有您能批准，所以不会随这次一起送审。门店设置发布后由您批准。",
  "{people} approves the allergen list, on Allergens. It does not hold this up.":
    "过敏原清单由{people}在“过敏原”页批准，不影响这次发布。",
  "Someone else's change to this store's hours is still waiting. It has to be approved or declined before this can go further.":
    "别人对这家店营业时间的修改还在等待处理。要先批准或驳回，这里才能继续。",
  "Decide it on Hours & ordering": "到“营业时间与点单”处理",
  "What you are approving": "您要批准的内容",
  "Approve and continue": "批准并继续",
  "What was sent": "已送审的内容",
  "the store name": "门店名称",
  "the street address": "街道地址",
  "the city or town": "城市",
  "the province or territory": "省或地区",
  "the postal code": "邮编",
  "the store phone number": "门店电话",
  "the business name on receipts": "收据上的商家名称",
  "the GST/HST number": "GST/HST 号码",
  "the QST number": "QST 号码",
  "the PST number": "PST 号码",
  "the days you open": "营业的日子",
  "when you open and close": "开门和打烊时间",
  "last orders": "最后点单时间",
  "preparation time": "备餐时间",
  "dine-in, pickup or both": "堂食、自取或两者",
  "your opening hours": "营业时间",
  "the box above": "上面的勾选框",
  "Answer these once and press the button at the end. Guests can order after that, once your menu is listed and your tables have codes.":
    "这些只需回答一次，最后按一个按钮。之后菜单上架、桌子有了二维码，客人就能点餐。",
  "Your store": "您的门店",
  "Store phone number": "门店电话",
  "Guests call this number about their order, and it goes on your receipts.":
    "客人会打这个电话询问订单，收据上也会显示。",
  "The legal or operating name of the business, as registered.": "商家登记的法定名称或经营名称。",
  "For example 123456789RT0001. Leave empty if the business is not registered.":
    "例如 123456789RT0001。商家未登记就留空。",
  "Offer tips": "提供小费",
  "Guests choose {low}%, {mid}%, {high}%, another amount or No tip; nothing is chosen for them. You can switch this at any time in Store features, and it works at once.":
    "客人可选 {low}%、{mid}%、{high}%、其他金额或不加小费，不替客人预选。随时可以在“门店功能”里更改，立即生效。",
  "What you are waiting for": "正在等待",
  "Come back here once they have: nothing else is needed from you now.":
    "对方处理好后再回到这里：现在不需要您做别的。",
  "Save your details first: they need your province.":
    "请先保存您的信息：对方需要知道您所在的省份。",
  "{people} also approves here, so they check what you send before it is published.":
    "{people}也有批准权，所以您送审的内容要由对方核对后才发布。",
  "I run this business on my own and approve the above. This turns on approving on my own for the whole business: wherever nobody else holds the approval, I approve my own prices, menus, recipes, allergen lists, Store setup and larger refunds. Each needs my code and is recorded as approved by me alone. If I add a second owner, they approve instead.":
    "这家店由我一人经营，我批准以上内容。这会为整个品牌打开“自行批准”：凡是没有别人能批准的地方，我自己批准价格、菜单、配方、过敏原清单、门店设置和较大金额的退款。每次都要验证码，并记录为由我一人批准。如果我增加第二位店主，就改由对方批准。",
  "I checked the above and approve it on my own. Each is recorded as approved by me alone.":
    "我已核对以上内容并自行批准。每一项都记录为由我一人批准。",
  "Save my details": "保存我的信息",
  "Publish my store setup": "发布我的门店设置",
  "Send for approval": "送审",
  "Still to do: {items}.": "还差：{items}。",
  "All settings, step by step": "所有设置（分步）",
  "Add your menu": "添加菜单",
  "Your store setup is published. The allergen list still needs your approval before you list a menu.":
    "门店设置已发布。过敏原清单还需要您批准，之后才能上架菜单。",
  "Your store setup is published. The allergen list is waiting for {people}. They approve it on Allergens.":
    "门店设置已发布。过敏原清单正在等待{people}批准，在“过敏原”页批准。",
  "Your store setup is published.": "门店设置已发布。",
  "{item}: {group} has no choice guests start with that is still offered. Under Option sets, open {group} and offer that choice again, or let another choice be the default. Then save the dish.":
    "{item}：「{group}」里没有仍在供应的默认选项。请在“选项组”中打开「{group}」，重新供应该选项，或把另一个选项设为默认，然后再保存这道菜。",
  "{item}: {group} has no choice guests start with that is still offered. Under Option sets, open {group} and offer that choice again, or let another choice be the default. Then list the menu again. Nothing was listed.":
    "{item}：「{group}」里没有仍在供应的默认选项。请在“选项组”中打开「{group}」，重新供应该选项，或把另一个选项设为默认，然后再上架菜单。这次没有上架任何内容。",
  "{item}: one of its choice groups has no choice guests start with that is still offered. Under Option sets, offer that choice again, or let another choice be the default. Then save the dish.":
    "{item}：有一个选项组里没有仍在供应的默认选项。请在“选项组”中重新供应该选项，或把另一个选项设为默认，然后再保存这道菜。",
  "{item}: one of its choice groups has no choice guests start with that is still offered. Under Option sets, offer that choice again, or let another choice be the default. Then list the menu again. Nothing was listed.":
    "{item}：有一个选项组里没有仍在供应的默认选项。请在“选项组”中重新供应该选项，或把另一个选项设为默认，然后再上架菜单。这次没有上架任何内容。",
  "{item}: a choice in {group} was removed. Close the dish, open it again and save it.":
    "{item}：「{group}」里有一个选项已被删除。请关闭这道菜，重新打开后再保存。",
  "{item}: a choice in one of its groups was removed. Close the dish, open it again and save it.":
    "{item}：有一个选项组里的选项已被删除。请关闭这道菜，重新打开后再保存。",
  "{item}: its choices in {group} changed. Open the dish, check its choices, save it, then list the menu again.":
    "{item}：「{group}」的选项有变动。请打开这道菜，检查选项并保存，然后再上架菜单。",
  "One of this product's choice groups no longer fits it: a choice was removed, or the choice guests start with is no longer offered. Check the group under Option sets, then save again.":
    "这个商品的某个选项组已不再适用：有选项被删除，或顾客默认的选项已不再供应。请在“选项组”中检查该选项组，然后再保存。",
  "Listing stopped before anything was listed: some choices were set to make no change at their new quantities, the rest not yet. Guests see nothing new. List it again to finish.":
    "上架在任何内容上架之前停止了：部分选项已按新的数量设为“不改变配方”，其余还没有。顾客看不到任何新内容。请再点一次“上架”完成。",
  "One of this dish's choice groups no longer fits it: a choice was removed, or the choice guests start with is no longer offered. Check the group under Option sets, then save the dish again.":
    "这道菜的某个选项组已不再适用：有选项被删除，或顾客默认的选项已不再供应。请在“选项组”中检查该选项组，然后再保存这道菜。",
  "{item}: one of its choices no longer fits its choice group (an option was removed, or a default is no longer offered). Open the dish, check its choices, save it, then list the menu again.":
    "{item}：有一项选项已不符合它的选项组（某个选项被移除，或默认选项已不再提供）。请打开这道菜，检查它的选项并保存，然后重新上架菜单。",
  "The store's name, address or phone was changed after the store setup was sent, so it can't be approved as it is. Ask whoever sent it to open Store setup and send it again, or send it back.":
    "门店设置送审之后，店名、地址或电话又改过了，所以不能按原样批准。请让送审的人打开“门店设置”重新送审，或者把它退回。",
  "Your store's name, address or phone was changed after this was sent. Press Change my answers and send it again, so what is approved is what customers see.":
    "送审之后，门店的店名、地址或电话又改过了。请按“修改我的回答”后重新送审，让批准的内容和顾客看到的一致。",
  "This store's setup was already published, on another device or by another Owner, so what was on that page was not saved. Check the live settings below and change them here if you need to.":
    "这家店的设置已经发布过了（在另一台设备上，或由另一位店主发布），所以那一页上的内容没有保存。请看下面的在营设置，需要的话在这里修改。",
  "After your store setup": "门店设置发布之后",
  "Only you hold allergen list approval, so nobody else can approve this list. To approve it yourself, the brand owner turns on Sole operator in Store setup; then come back here.":
    "过敏原清单只有您能批准，所以没有别人能批准这份清单。要自己批准，请品牌负责人先在门店设置里打开“独立经营者”，然后回到这里。",
  "Only I can approve {what} here. I checked it and approve it on my own; it needs my code and is recorded as approved by me alone.":
    "这里只有我能批准{what}。我已核对并自行批准；需要验证码，并记录为由我一人批准。",
  "Approve your allergen list first: open Allergens, approve the list, then list the menu.":
    "请先批准过敏原清单：打开“过敏原”，批准清单，再上架菜单。",
  "{item} has too many choice combinations to list. Remove a choice or split it into two dishes. Nothing was changed.":
    "{item}的选项组合太多，无法上架。请去掉一个选项，或拆成两道菜。没有做任何改动。",
  "Looked at whether your Store is ready and when its last order came":
    "查看了门店是否就绪和最近一单的时间",
  "We can't read the merchants right now.": "现在读不出商家。",
  "Last order": "最近一单",
  "Guests can order": "客人可以下单",
  "Still setting up: no menu or kitchen": "还在设置：没有菜单和厨房",
  "Still setting up: no menu listed": "还在设置：菜单没上架",
  "Still setting up: no kitchen": "还在设置：没有厨房",
  "The Owner allows you to change settings.": "店主允许你更改设置。",
  "The Owner allows you to change settings until": "店主允许你更改设置，截止到",
  "Read-only: the Owner hasn't allowed changes right now.": "只读：店主目前没有允许更改。",
  Settings: "设置",
  "Set up": "已设置",
  "Not set up: guests can't order here yet": "未设置：顾客暂时不能在此下单",
  "The kitchen is set up.": "厨房已设置好。",
  "Pickup changed.": "取餐设置已更改。",
  "Turn pickup off": "关闭取餐",
  "Turn pickup on": "打开取餐",
  "You can't take payment, refund, comp, discount or void, or change staff, roles or payment accounts, even when changes are allowed. Guide the Owner to do those themselves.":
    "即使店主允许更改，你也不能收款、退款、免单、折让或作废，也不能更改员工、角色或收款账户。请指导店主自己操作。",
  "No menus yet.": "还没有菜单。",
  Listed: "已上架",
  "Not listed": "未上架",
  "Recent orders": "最近的订单",
  "No orders yet.": "还没有订单。",
  Guest: "顾客",
  "Guest contact details are hidden from support.": "顾客的联系方式对平台支持是遮住的。",
  "Allow or stop platform support changing settings, and read the support access log":
    "允许或停止平台支持更改设置，并查看支持访问记录",
  "Waiting to be accepted": "等待接单",
  "Refused and refunded": "已拒单并退款",
  "Can't read this right now": "暂时读取不到",
  // WP-2423 取舍 18 DEC-MEMBER-POINTS
  Points: "积分",
  "Loading points…": "正在读取积分…",
  "We can't show points right now. Nothing was changed.": "暂时无法显示积分。没有做任何更改。",
  "Guests at this Store can join and earn after they pay. Points work at every Store of this brand that has them on.":
    "这家店的客人付款后可以加入并积分。积分在这个品牌开通积分的各店通用。",
  "Points are off at this Store: guests aren't asked to join, and can't earn or use points here. Members keep their points.":
    "这家店的积分已关闭：不会请客人加入，也不能在这里积分或使用积分。会员的积分保留。",
  "Only for orders guests place by scanning the QR code. Orders on your own register don't earn.":
    "只限客人扫码点的单。你们自己收银机上的单不积分。",
  "Points so far": "积分概况",
  Members: "会员",
  Issued: "发出",
  Used: "用掉",
  "Given back on refunds": "退款退回",
  "Taken back on refunds": "退款扣回",
  Expired: "已过期",
  "Gone when members left": "退出作废",
  Outstanding: "未用",
  "Owed by members": "会员欠分",
  "Value of points used, tax included": "用掉积分的金额（含税）",
  "Points used are discounts on the bill. The sale stays recorded at its price; reports show them as points used.":
    "积分抵扣是账单上的折扣。销售仍按原价记录，报表单独列出积分抵扣。",
  Rules: "规则",
  "Points for each $1 of dishes paid": "菜品每付 $1 得几分",
  "Points that take $1 off": "多少分抵 $1",
  "Fewest points a guest can use": "最少可用积分",
  "Points go up in steps of": "每次增加的积分",
  "Points expire after this many days with no activity": "多少天没有活动后积分过期",
  "Text the guest this many days before": "提前多少天短信通知客人",
  "Save rules": "保存规则",
  "Only the Owner can change the rules.": "只有店主可以改规则。",
  "Saved. New points and uses follow these rules from now on.":
    "已保存。之后的积分和使用都按这些规则。",
  "Someone else changed the rules just now. Here is what they are now.":
    "别人刚改了规则，这是现在的规则。",
  "Those numbers can't be used. Check them and try again.": "这些数字不能用，请检查后再试。",
  "Dishes guests can get with points": "客人可以用积分换的菜",
  "{dish} · {points} points": "{dish} · {points} 分",
  "No members yet.": "还没有会员。",
  Phone: "手机",
  "Earned in all": "累计获得",
  Joined: "加入时间",
  "Last activity": "最近活动",
  "Offers by text": "优惠短信",
  "{points} owed": "欠 {points} 分",
  "Points for guests": "客人积分",
  "Change the points rules": "修改积分规则",
  "See members and the points report": "查看会员和积分报表",
  "After paying, guests can join with their phone number, earn points on dishes and use them on a bill, on orders they place by scanning the QR code. Turned off, guests aren't asked here and members keep their points.":
    "客人付款后可以用手机号加入，菜品可以积分，也可以在账单上使用积分，只限扫码点的单。关闭后不会请这里的客人加入，会员的积分保留。",
  "Comps, discounts and points used": "免单、折扣和积分抵扣",
  "Of that, points guests used": "其中客人用积分抵扣",
  // Home, rebuilt after the Owner's 2026-11-03 walkthrough.
  "Waiting for pickup": "等待取餐",
  "This list may be missing something": "这个列表可能不全",
  "Could not read: {value}": "没能读取：{value}",
  "Not read": "没读到",
  "Food ready to serve": "有菜可以上桌",
  "To serve": "待上桌",
  "Pickups waiting on a remake": "取餐单在等重做",
  "Don't hand over yet": "先别交给客人",
  "Not sent yet": "还没发出",
  "{open} open": "{open} 个未解决",
  "The store system could not be checked": "没能检查门店系统",
  "Not checked": "没检查到",
  "The store system was checked again": "门店系统已重新检查",
  "Nothing from the store system needs attention.": "门店系统没有需要处理的问题。",
  "Store system problems are not being checked": "门店系统的问题现在没人在查",
  "Store system: could not be checked": "门店系统：没能检查",
  "Store system: problems are not being checked": "门店系统：问题现在没人在查",
  "Store system: needs attention, see the list above": "门店系统：有问题，请看上面的列表",
  "Store system: update in progress": "门店系统：正在更新",
  "Store system: all good": "门店系统：一切正常",
  "Store system: not checked yet": "门店系统：还没有检查",
  "Store system: last checked {observedAt}": "门店系统：最近检查 {observedAt}",
  " · as of {observedAt}": " · 截至 {observedAt}",
  " · Some checks last ran {observedAt}": " · 部分检查最近一次运行于 {observedAt}",
  "Call BOP support: {value}": "致电 BOP 技术支持：{value}",
  "(test number)": "（测试号码）",
  "Keep taking orders on your own POS or on paper, and take payment on the card machine. Ask BOP support to check the store system.":
    "继续用店里自己的收银机或纸单点单，用刷卡机收款。请 BOP 技术支持检查门店系统。",
  "Pause online ordering if staff screens still work. Keep taking orders on your own POS or on paper, and take payment on the card machine. Ask BOP support to restart the store system.":
    "如果员工页面还能用，就暂停线上点单。继续用店里自己的收银机或纸单点单，用刷卡机收款。请 BOP 技术支持重启门店系统。",
  "BOP support: find out why the named task failed and restart it today. Orders, guests and payments are not affected, but customer contacts or old card payment messages are kept past their deletion date until it runs.":
    "BOP 技术支持：查明出错任务失败的原因，今天内重启。订单、客人和付款不受影响，但在它恢复之前，客人联系方式或旧的刷卡付款消息会超过删除期限仍被保留。",
  "BOP support: find out why it stopped (its output just before the restart names the code) and fix the cause today. The restaurants have nothing to do.":
    "BOP 技术支持：查明它停止的原因（重启前的输出写着错误代码），今天内修好。餐厅不需要做什么。",
  "Some background work has stopped. Check Orders and Exceptions for waiting work; BOP support has to restart it.":
    "部分后台工作已停止。请到“订单”和“异常”页查看有没有待处理的工作；需要 BOP 技术支持重启。",
  "Background work": "后台工作",
  "Background work of the other Stores": "其他门店的后台工作",
  "Day-end settlement is not set up for this Store": "这家店还没有设置日结",
  "This Store has a closed business day but no day-end settlement, so its payments are not being compared with the payment provider.":
    "这家店已有结束的营业日，但还没有日结，所以它的付款没有与支付方核对。",
  "BOP support: record this Store's first closed business day so its day-end settlement starts.":
    "BOP 技术支持：记录这家店第一个已结束的营业日，让它的日结开始运行。",
  "Some Stores are not being checked": "有门店没有在检查",
  "Some Stores need BOP support": "有门店需要 BOP 技术支持处理",
  "BOP support: {steps}.": "BOP 技术支持：{steps}。",
  "run the status check": "运行状态检查",
  "run the status check and find out why the checks named here are not running":
    "运行状态检查，查清这里列出的门店的检查为什么没有运行",
  "restart the background work named here": "重启这里列出的门店的后台工作",
  "record the first closed business day of those with no settlement":
    "给没有日结的门店记录第一个已结束的营业日",
  "renew those named as ending soon, right after the installation itself (their owners hear only in the last day)":
    "安装本身续期后，马上给列出的快到期门店续期（这些门店的老板只在最后一天才会收到提醒）",
  "set the support number in the alert settings, so their owners have someone to call":
    "在告警设置里填上技术支持电话，这些门店的老板才有电话可打",
  "Ordering at this Store is about to stop": "这家店的点单服务快要停止了",
  "Ordering at this Store has stopped": "这家店的点单服务已经停止",
  "Ordering at this Store": "这家店的点单服务",
  "Ordering at this Store stops in {duration}": "这家店的点单服务还有{duration}就会停止",
  "Only BOP support can renew it: call them now, or tell your manager. If it stops, keep taking orders on your own POS or on paper, and take payment on the card machine.":
    "只有 BOP 技术支持能续期：请马上联系他们，或告诉经理。如果停了，继续用店里自己的收银机或纸单点单，用刷卡机收款。",
  "Only BOP support can renew it: call them now, or tell your manager. Keep taking orders on your own POS or on paper, and take payment on the card machine.":
    "只有 BOP 技术支持能续期：请马上联系他们，或告诉经理。继续用店里自己的收银机或纸单点单，用刷卡机收款。",
  "Ordering at this Store stops in {duration} unless BOP support renews it. Call BOP support now. If it stops, keep taking orders on your own POS or on paper, and take payment on the card machine.":
    "这家店的点单服务还有{duration}就会停止，除非 BOP 技术支持完成续期。请马上联系 BOP 技术支持。如果停了，继续用店里自己的收银机或纸单点单，用刷卡机收款。",
  "Call BOP support now. Keep taking orders on your own POS or on paper, and take payment on the card machine.":
    "请马上联系 BOP 技术支持。继续用店里自己的收银机或纸单点单，用刷卡机收款。",
  "When it stops, guests cannot order and staff cannot use the store screens. Only BOP support can renew it.":
    "停止后，客人无法点单，员工也无法使用门店页面。只有 BOP 技术支持能续期。",
  "Guests cannot order and staff cannot use the store screens until BOP support renews it.":
    "在 BOP 技术支持完成续期之前，客人无法点单，员工也无法使用门店页面。",
  "Not being checked: {names}.": "没有在检查：{names}。",
  "Some checks could not run: {names}.": "部分检查无法运行：{names}。",
  "Background work needs a person: {names}.": "后台工作需要人处理：{names}。",
  "Closed business days with no day-end settlement: {names}.": "营业日已结束但没有日结：{names}。",
  "Closed business days whose day-end settlement has not run: {names}.":
    "有已结束的营业日还没有跑日结：{names}。",
  "check the day-end settlement worker of those Stores": "检查这些门店的日结后台任务",
  "Day-end check with the payment provider has not run": "日结还没有和支付方核对",
  "Day-end check with the payment provider has run again": "日结已重新和支付方核对",
  "1 closed business day has not been compared with the payment provider (closed {duration} ago).":
    "有 1 个已结束的营业日还没有和支付方核对（{duration}前结束）。",
  "{count} closed business days have not been compared with the payment provider (the oldest closed {duration} ago).":
    "有 {count} 个已结束的营业日还没有和支付方核对（最早的 {duration}前结束）。",
  "Nothing to change in the store: online payments are taken as usual. The check runs by itself once it is fixed; BOP support can see this.":
    "店里不用做什么，线上付款照常收。修好后核对会自动补做；BOP 技术支持能看到这条提醒。",
  "No support number to call: {names}.": "没有可打的技术支持电话：{names}。",
  "Ordering setup ending soon: {names}.": "点单服务快到期：{names}。",
  "{names} and {count} more": "{names}和另外 {count} 家",
  "System details": "系统详情",
  "Pickup orders cannot be taken": "现在无法接自取订单",
  "Pickup times are running out": "自取时间快用完了",
  "Guests' phone payments are not starting": "客人的手机付款开始不了",
  "Secure connection certificate has expired": "安全连接证书已过期",
  "Secure connection certificate expires soon": "安全连接证书快到期了",
  "The store's ordering setup has expired": "门店点单服务已到期",
  "The store's ordering setup expires soon": "门店点单服务快到期了",
  "Follow the store outage procedure (pause online ordering, take paper orders). Ask BOP support to check the store system and restart it.":
    "按门店停机流程处理（暂停线上点单，改用纸质点单）。请 BOP 技术支持检查门店系统并重启。",
  "Pause online ordering if staff screens still work, otherwise follow the store outage procedure. Ask BOP support to restart the store system.":
    "如果员工页面还能用，就暂停线上点单；否则按门店停机流程处理。请 BOP 技术支持重启门店系统。",
  "Follow the store outage procedure. Ask BOP support to check the store system and restart it.":
    "按门店停机流程处理。请 BOP 技术支持检查门店系统并重启。",
  "Ask BOP support to check the store system and restart it.":
    "请 BOP 技术支持检查门店系统并重启。",
  "Ask BOP support to find out what failed and restart the part named in this alert. Check Orders and Exceptions for work that may be waiting.":
    "请 BOP 技术支持查明出错原因，并重启这条提醒里提到的部分。查看“订单”和“异常”，看有没有等着处理的事。",
  "Do not take a second payment from guests who say they paid. Check Orders and Exceptions; ask BOP support to review the stuck updates and send them again.":
    "客人说已付款的，不要再收一次。查看“订单”和“异常”；请 BOP 技术支持检查卡住的更新并重新发送。",
  'Hand over ready orders in person: check the order number plus the guest\'s name or phone number. Compare the kitchen board with Orders. Ask BOP support to look into this now; if it is not fixed, this becomes "Order or payment updates are stuck".':
    "做好的订单由员工当面交给客人：核对订单号，以及客人的姓名或电话。对照厨房看板和“订单”。现在就请 BOP 技术支持查看；如果没有解决，这条提醒会变成“订单或付款更新卡住了”。",
  'Open Orders: these orders are listed first with today\'s. Make and hand over one the guest still wants, or cancel it (the guest is refunded and the ingredients go back into stock). For an order that is already finished, choose "Release held ingredients".':
    "打开“订单”：这些订单和今天的订单一起排在最前面。客人还要的，做好交给客人；不要的就取消（客人会收到退款，配料回到库存）。已经完成的订单，选择“释放占用的配料”。",
  "Take pickup orders on paper (order sheet, items, name, time) and take payment on the card machine, then enter them once this clears. Ask BOP support to check the pickup times now.":
    "自取订单先记在纸上（点单纸、菜品、姓名、时间），在刷卡机上收款，等这条提醒消失后再录入系统。现在就请 BOP 技术支持检查自取时间。",
  "Nothing changes for guests yet. Ask BOP support to check the pickup times today; if it reaches the last hour, take pickup orders on paper.":
    "客人暂时不受影响。今天内请 BOP 技术支持检查自取时间；如果只剩最后一小时，自取订单改记在纸上。",
  "Take payment on the card machine or in cash: tables that pay at the end pay from Tables; guests who pay before ordering order with staff instead. If it goes on, pause pickup in Hours & ordering. Never take a second payment from a guest whose phone says paid. Call BOP support. This clears once a guest's phone payment starts again.":
    "改用刷卡机或现金收款：吃完再付的桌在“桌台”里收款；先付再点的客人改由员工点单。如果一直这样，在“营业时间与点单”里暂停自取。客人手机上显示已付款的，不要再收一次。请联系 BOP 技术支持。客人的手机付款能开始后，这条提醒会自动消失。",
  "Tell guests who ask that their receipt will appear on their order page once this is fixed. Owner: in Store setup, Settings that need approval, choose a published receipt template, then send, approve and publish the setup. Receipts for orders paid meanwhile then follow automatically; if this lasted over 30 minutes, ask BOP support to send stuck updates again.":
    "有客人问起，告诉他们修好后收据会显示在订单页面上。店主：在“门店设置”的“需审批的设置”里选择一个已发布的收据模板，然后发送、批准并发布设置。这段时间已付款订单的收据之后会自动补上；如果持续超过 30 分钟，请 BOP 技术支持重新发送卡住的更新。",
  "Pause all services in Hours & ordering until closing (can resume early). Tell seated tables to order with staff. New orders: paper slip, card machine. A guest who paid: no second payment; kitchen slip with order number. Call BOP support now; stay on paper until they say it is fixed. Then enter paper orders, refunded ones too; a slip whose order is open: accept it, mark it ready, don't remake it.":
    "请在“营业时间与点单”里暂停所有服务，一直到打烊（可以提前恢复）；已入座的客人请找员工点单。新订单：写纸条，用刷卡机收款。客人已经付过款的，不要再收一次；写一张给厨房的纸条，注明订单号。请立即联系 BOP 技术支持，在他们确认修好之前继续用纸质点单。之后把纸质订单录入系统，已自动退款的也要录入；纸条上的订单没有退款的，不要录入，在系统里接单并标记做好，不要重做。",
  "Pause pickup in Hours & ordering until closing (can resume early). New pickup orders: paper slip, card machine. A guest who paid: no second payment; kitchen slip with order number. An unaccepted order refunds itself. Call BOP support now; stay on paper until they say it is fixed. Then enter paper orders, refunded ones too; a slip whose order is open: accept it, mark it ready, don't remake it.":
    "请在“营业时间与点单”里暂停自取，一直到打烊（可以提前恢复）。新的自取订单：写纸条，用刷卡机收款。客人已经付过款的，不要再收一次；写一张给厨房的纸条，注明订单号。这种订单如果没人接单，会自动退款。请立即联系 BOP 技术支持，在他们确认修好之前继续用纸质点单。之后把纸质订单录入系统，已自动退款的也要录入；纸条上的订单没有退款的，不要录入，在系统里接单并标记做好，不要重做。",
  "Pause dine-in in Hours & ordering until closing (can resume early). Tell seated tables to order with staff. New rounds: paper slip, card machine. A guest who paid: no second payment; kitchen slip with order number. Call BOP support now; stay on paper until they say it is fixed. Then enter the paper orders; for a slip with an order number, accept that order, mark it ready, do not remake it.":
    "请在“营业时间与点单”里暂停堂食，一直到打烊（可以提前恢复）；已入座的客人请找员工点单。新的轮次：写纸条，用刷卡机收款。客人已经付过款的，不要再收一次；写一张给厨房的纸条，注明订单号。请立即联系 BOP 技术支持，在他们确认修好之前继续用纸质点单。之后把纸质订单录入系统；纸条上有订单号的不要录入，在系统里接单并标记做好，不要重做。",
  "Tables that pay before each round order further rounds with staff: paper slip, card machine. Tables that pay at the end carry on as usual. A guest who paid: no second payment; kitchen slip with order number. Call BOP support now; stay on paper until they say it is fixed. Then enter the paper orders; for a slip with an order number, accept that order, mark it ready, do not remake it.":
    "每轮先付的桌，追加轮次请找员工：写纸条，用刷卡机收款。最后一起付（吃完再付）的桌照常进行。客人已经付过款的，不要再收一次；写一张给厨房的纸条，注明订单号。请立即联系 BOP 技术支持，在他们确认修好之前继续用纸质点单。之后把纸质订单录入系统；纸条上有订单号的不要录入，在系统里接单并标记做好，不要重做。",
  "Tables that pay before each round: one with an unpaid round cannot be closed and that round cannot be cancelled here, so trying again will not help. Seat the next party at another table and note those tables. Tables that pay at the end carry on and close once they pay. Call BOP support now: they have to fix this. Close the noted tables once they say it is fixed.":
    "每轮先付的桌：有未付款轮次的桌子关不了，这一轮在这里也取消不了，重试没有用。请把下一桌客人安排到别的桌子，并记下这些桌号。最后一起付（吃完再付）的桌照常进行，付完款就能关闭。请立即联系 BOP 技术支持，这个问题需要他们处理。等他们确认修好后，再关闭记下的桌子。",
  "Nothing to do in the store today. Ask BOP support to fix this before you turn pickup on.":
    "今天店里不用做什么。开启自取之前，请先让 BOP 技术支持处理好这个问题。",
  "Nothing to do in the store today. Ask BOP support to fix this before you turn dine-in on.":
    "今天店里不用做什么。开启堂食之前，请先让 BOP 技术支持处理好这个问题。",
  'Take new orders on paper (items, name, table or pickup time) and take payment on the card machine, then enter them once this clears. Owner: in Store setup, Settings that need approval, Review and publish, choose "Use the live Store\'s settings" for tax, then send, approve and publish. Otherwise ask BOP support.':
    "新订单先记在纸上（菜品、姓名、桌号或自取时间），在刷卡机上收款，等这条提醒消失后再录入系统。店主：在“门店设置”的“需审批的设置”里“核对并发布”这一步，税务选择“使用当前门店的设置”，然后发送、批准并发布。否则请联系 BOP 技术支持。",
  "Open Exceptions to see each difference. For a business day's totals, open Settlement and choose that day; it explains the difference and what to do.":
    "打开“异常”查看每一项差异。如果是某个营业日的总额差异，打开“结算”并选择那一天，页面会说明差异和处理办法。",
  "Open Settlement, review the listed business day and resolve each item.":
    "打开“结算”，查看列出的营业日，逐项处理。",
  "Ask BOP support to run the backup by hand and check free disk space. Store operation is not affected.":
    "请 BOP 技术支持手动备份一次，并检查剩余磁盘空间。门店营业不受影响。",
  "Ask BOP support to run a backup now and check that the scheduled backup is running.":
    "请 BOP 技术支持马上备份一次，并检查定时备份是否在运行。",
  "Ask BOP support to take a new backup and test that it can be restored. Keep the previous backups.":
    "请 BOP 技术支持重新备份一次，并测试能否恢复。保留之前的备份。",
  "Ask BOP support to check the off-site folder or drive is connected and has space.":
    "请 BOP 技术支持检查异地备份的文件夹或硬盘是否已连接、是否还有空间。",
  "Ask BOP support to renew the secure connection certificate and set up the new one on staff devices.":
    "请 BOP 技术支持更新安全连接证书，并在员工设备上装好新证书。",
  "Approve a new end date and ask BOP support to renew it during a planned update before it expires.":
    "确认新的到期日，并请 BOP 技术支持在到期前的计划更新时续期。",
  "Ask BOP support to free space (old system files, old backup copies) or add storage.":
    "请 BOP 技术支持清理空间（旧的系统文件、旧的备份副本）或增加存储空间。",
  "Ask BOP support to find out why these checks could not run.":
    "请 BOP 技术支持查明这些检查为什么没能运行。",
  "Check the alert account details and send a test alert. Watch this Home screen meanwhile.":
    "检查提醒账号信息，并发送一条测试提醒。在此期间请留意这个首页。",
  "a while": "一段时间",
  "less than a minute": "不到一分钟",
  "{count} minutes": "{count}分钟",
  "{count} hours": "{count}小时",
  "{count} days": "{count}天",
  "A background task": "一项后台工作",
  "Staff and ordering service": "员工和点单服务",
  "Customer ordering pages and staff screens": "客人点单页和员工页面",
  "Order processing": "订单处理",
  "Kitchen board updates": "厨房看板更新",
  "Payment checks": "付款核对",
  "Day-end settlement": "日结",
  "Table service follow-ups": "堂食后续处理",
  "order updates": "订单更新",
  "waiting for payment results": "等待付款结果",
  "stock release": "释放库存",
  "unpaid pickup expiry": "未付款自取单到期处理",
  "table checkout expiry": "桌台结账到期处理",
  "refunds to guests' cards from table payments": "堂食付款退回客人银行卡",
  "customer contact deletion": "删除客人联系方式",
  "old card payment message deletion": "删除旧的刷卡付款消息",
  "pickup times": "自取时间",
  cancellations: "取消处理",
  "automatic refunds": "自动退款",
  "kitchen board": "厨房看板",
  "payment checks": "付款核对",
  "day-end settlement": "日结",
  "table follow-ups": "堂食后续处理",
  "background work": "后台工作",
  "{name} ({part})": "{name}（{part}）",
  "{names} and more": "{names}等",
  dump: "导出数据",
  "restore check": "恢复检查",
  "off-site copy": "异地备份",
  retention: "清理旧备份",
  backup: "备份",
  "the store data folder": "门店数据文件夹",
  "the backup folder": "备份文件夹",
  "the database disk": "数据库磁盘",
  "the off-site backup folder": "异地备份文件夹",
  "{disk} has {free} free ({percent}%)": "{disk}还剩 {free}（{percent}%）",
  "the service status": "服务状态",
  "payment and settlement status": "付款和结算状态",
  "the backup status": "备份状态",
  "the certificate": "证书",
  "the store setup end date": "门店点单服务到期日",
  "disk space": "磁盘空间",
  "the receipt template check": "收据模板检查",
  "the check for orders holding stock": "订单占用库存的检查",
  "the check for pickup times": "自取时间检查",
  "the check that phone payments are starting": "手机付款能否开始的检查",
  "the check that orders can be priced": "订单能否计价的检查",
  "the check of the store's order rules": "门店订单规则的检查",
  "the check for payment differences": "支付差异检查",
  "the day-end settlement check": "日结检查",
  "the check for closed business days": "已结束营业日的检查",
  "Email alerts": "邮件",
  "Phone alerts": "电话或消息",
  "Another alert channel": "某个提醒渠道",
  "The ordering service has failed its health check for {duration}. Staff screens and online ordering are probably not working.":
    "点单服务已有{duration}检查不通过。员工页面和线上点单很可能无法使用。",
  "The secure customer ordering page has not loaded for {duration}. Guests cannot scan, order or pay online.":
    "客人点单页已有{duration}打不开。客人无法扫码、点单或在线付款。",
  "The staff app (Orders, Kitchen, Pickup) has not loaded for {duration}.":
    "员工系统（订单、厨房、自取）已有{duration}打不开。",
  "The part of the system that watches background work has not reported since the checks started. Background work (kitchen updates, payment checks, refunds) may have stopped.":
    "负责看管后台工作的部分从检查开始后就没有回报。后台工作（厨房更新、付款核对、退款）可能已经停了。",
  "The part of the system that watches background work last reported {duration} ago. Background work (kitchen updates, payment checks, refunds) may have stopped.":
    "负责看管后台工作的部分上次回报是在{duration}前。后台工作（厨房更新、付款核对、退款）可能已经停了。",
  "{names} has kept failing and will not fix itself.": "{names}一直出错，不会自行恢复。",
  "{names} stopped unexpectedly and was started again automatically. Work that was waiting is picked up again.":
    "{names}意外停止，已自动重新启动。等待中的工作会接着处理。",
  "{names} have kept failing and will not fix themselves.": "{names}一直出错，不会自行恢复。",
  "{count} updates (such as a payment result or an order change) could not be processed after automatic retries (oldest {duration} ago). Paid orders may look unpaid, not reach the kitchen, or not show as ready for pickup after the kitchen finished them.":
    "有 {count} 条更新（比如付款结果或订单变更）自动重试后仍未处理成功（最早的在{duration}前）。已付款的订单可能显示未付款、没有送到厨房，或厨房做好后没有显示可取餐。",
  "{count} order updates are being retried (failing for {duration}). Ready orders may not show for pickup yet, and kitchen or payment changes may be late.":
    "有 {count} 条订单更新正在重试（已失败{duration}）。做好的订单可能还没显示可取餐，厨房或付款的变更也可能延迟。",
  "{count} orders from earlier days still have ingredients set aside (the oldest for {duration}). Items made from them can show as sold out to guests although the stock is on the shelf.":
    "有 {count} 笔较早营业日的订单还占用着配料（最久的已占用{duration}）。用这些配料做的菜可能对客人显示售罄，其实货架上还有。",
  "No pickup times are set up for now, so guests cannot place pickup orders online and staff cannot take them at the counter. Dine-in is not affected.":
    "现在没有设好的自取时间，所以客人无法在线下自取订单，员工也无法在柜台接自取订单。堂食不受影响。",
  "Pickup times are set up only for the next {duration}. After that, guests cannot place pickup orders online and staff cannot take them at the counter.":
    "自取时间只设到接下来的{duration}。之后客人无法在线下自取订单，员工也无法在柜台接自取订单。",
  "{count} phone payments failed to start, the first {duration} ago, and none has started since. The payment provider is not answering or is refusing this store's payments. Guests are told they cannot pay on their phone now; nothing was charged.":
    "有 {count} 笔手机付款没能开始，第一笔在 {duration}前，之后没有一笔开始成功。支付服务商没有回应，或者拒绝了本店的付款。客人会被告知现在不能用手机付款；没有扣款。",
  "The Store's published settings could not be read, so guests who pay now do not get a receipt yet.":
    "读取不到门店已发布的设置，所以现在付款的客人暂时拿不到收据。",
  "The receipt template chosen in Store setup cannot be used, so guests who pay now do not get a receipt. Orders, payments and the kitchen are not affected.":
    "“门店设置”里选择的收据模板无法使用，所以现在付款的客人拿不到收据。订单、付款和厨房不受影响。",
  "Guests cannot order or pay on their phones, and staff may not be able to enter, accept or finish orders here. A pause tells new guests to order with staff; it does not reach seated tables. A table that pays at the end still pays at the end. A paid pickup order nobody can accept is refunded automatically about 30 minutes after payment (Orders shows the time), even if the guest has it. With their agreement take payment on the card machine and note it on the incident sheet now (a loss if they decline). Enter it as a Counter order recorded after an outage only once BOP support says it is fixed.":
    "客人无法在手机上点餐或付款，员工也可能无法在这里录入、接单或完成订单。暂停后，新来的客人会看到请找员工点单的提示；已入座的客人看不到。最后一起付（吃完再付）的桌仍然最后结账。已付款的自取订单如果没人接单，付款约 30 分钟后会自动退款（“订单”页显示时间），即使客人已经拿到餐也一样。遇到这种情况，请在客人同意后用刷卡机收款，并马上记在情况记录表上（客人不同意就记为损失）。等 BOP 技术支持确认修好后，再录入“柜台点单”（勾选“停电/断网后补录”）。",
  "Guests cannot order or pay for pickup on their phones, and staff may not be able to enter, accept or finish pickup orders here. A pause tells guests to order with staff. A paid pickup order nobody can accept is refunded automatically about 30 minutes after payment (Orders shows the time), even if the guest has it. With their agreement take payment on the card machine and note it on the incident sheet now (a loss if they decline). Enter it as a Counter order recorded after an outage only once BOP support says it is fixed. Dine-in is not affected.":
    "客人无法在手机上下自取订单或付款，员工也可能无法在这里录入、接单或完成自取订单。暂停后，客人会看到请找员工点单的提示。已付款的自取订单如果没人接单，付款约 30 分钟后会自动退款（“订单”页显示时间），即使客人已经拿到餐也一样。遇到这种情况，请在客人同意后用刷卡机收款，并马上记在情况记录表上（客人不同意就记为损失）。等 BOP 技术支持确认修好后，再录入“柜台点单”（勾选“停电/断网后补录”）。堂食不受影响。",
  "Guests at tables cannot order or pay on their phones, and staff may not be able to enter, accept or finish table orders here. A pause tells new guests to order with staff; it does not reach seated tables. A table that pays at the end still pays at the end. Pickup is not affected.":
    "堂食客人无法在手机上点餐或付款，员工也可能无法在这里录入、接单或完成堂食订单。暂停后，新来的客人会看到请找员工点单的提示；已入座的客人看不到。最后一起付（吃完再付）的桌仍然最后结账。自取不受影响。",
  "Some guests can still order and pay on their phones, but staff may not be able to accept or finish those orders, so they may not reach the kitchen. At a table that pays at the end, rounds may not send at all. A paid pickup order nobody can accept is refunded automatically about 30 minutes after payment (Orders shows the time), even if the guest has it. With their agreement take payment on the card machine and note it on the incident sheet now (a loss if they decline). Enter it as a Counter order recorded after an outage only once BOP support says it is fixed.":
    "有些客人还能在手机上点餐付款，但员工可能无法接单或完成这些订单，所以它们可能到不了厨房。最后一起付（吃完再付）的桌，点的菜可能根本发不出去。已付款的自取订单如果没人接单，付款约 30 分钟后会自动退款（“订单”页显示时间），即使客人已经拿到餐也一样。遇到这种情况，请在客人同意后用刷卡机收款，并马上记在情况记录表上（客人不同意就记为损失）。等 BOP 技术支持确认修好后，再录入“柜台点单”（勾选“停电/断网后补录”）。",
  "Guests can still order pickup and pay on their phones, but staff may not be able to accept or finish those orders, so they may not reach the kitchen. A paid pickup order nobody can accept is refunded automatically about 30 minutes after payment (Orders shows the time), even if the guest has it. With their agreement take payment on the card machine and note it on the incident sheet now (a loss if they decline). Enter it as a Counter order recorded after an outage only once BOP support says it is fixed. Dine-in is not affected.":
    "客人还能在手机上下自取订单并付款，但员工可能无法接单或完成这些订单，所以它们可能到不了厨房。已付款的自取订单如果没人接单，付款约 30 分钟后会自动退款（“订单”页显示时间），即使客人已经拿到餐也一样。遇到这种情况，请在客人同意后用刷卡机收款，并马上记在情况记录表上（客人不同意就记为损失）。等 BOP 技术支持确认修好后，再录入“柜台点单”（勾选“停电/断网后补录”）。堂食不受影响。",
  "Guests at tables can still order and pay on their phones, but staff may not be able to accept or finish those orders, so they may not reach the kitchen. At a table that pays at the end nobody pays per round: its rounds may not send at all, and it still pays at the end. Pickup is not affected.":
    "堂食客人还能在手机上点餐付款，但员工可能无法接单或完成这些订单，所以它们可能到不了厨房。最后一起付（吃完再付）的桌不是每轮先付：他们点的菜可能根本发不出去，结账仍然在最后。自取不受影响。",
  "Guests cannot order or pay for pickup on their phones, and staff may not be able to enter, accept or finish pickup orders here. A pause tells guests to order with staff. A paid pickup order nobody can accept is refunded automatically about 30 minutes after payment (Orders shows the time), even if the guest has it. With their agreement take payment on the card machine and note it on the incident sheet now (a loss if they decline). Enter it as a Counter order recorded after an outage only once BOP support says it is fixed.":
    "客人无法在手机上下自取订单或付款，员工也可能无法在这里录入、接单或完成自取订单。暂停后，客人会看到请找员工点单的提示。已付款的自取订单如果没人接单，付款约 30 分钟后会自动退款（“订单”页显示时间），即使客人已经拿到餐也一样。遇到这种情况，请在客人同意后用刷卡机收款，并马上记在情况记录表上（客人不同意就记为损失）。等 BOP 技术支持确认修好后，再录入“柜台点单”（勾选“停电/断网后补录”）。",
  "Guests at tables cannot order or pay on their phones, and staff may not be able to enter, accept or finish table orders here. A pause tells new guests to order with staff; it does not reach seated tables. A table that pays at the end still pays at the end.":
    "堂食客人无法在手机上点餐或付款，员工也可能无法在这里录入、接单或完成堂食订单。暂停后，新来的客人会看到请找员工点单的提示；已入座的客人看不到。最后一起付（吃完再付）的桌仍然最后结账。",
  "Guests can still order pickup and pay on their phones, but staff may not be able to accept or finish those orders, so they may not reach the kitchen. A paid pickup order nobody can accept is refunded automatically about 30 minutes after payment (Orders shows the time), even if the guest has it. With their agreement take payment on the card machine and note it on the incident sheet now (a loss if they decline). Enter it as a Counter order recorded after an outage only once BOP support says it is fixed.":
    "客人还能在手机上下自取订单并付款，但员工可能无法接单或完成这些订单，所以它们可能到不了厨房。已付款的自取订单如果没人接单，付款约 30 分钟后会自动退款（“订单”页显示时间），即使客人已经拿到餐也一样。遇到这种情况，请在客人同意后用刷卡机收款，并马上记在情况记录表上（客人不同意就记为损失）。等 BOP 技术支持确认修好后，再录入“柜台点单”（勾选“停电/断网后补录”）。",
  "Guests at tables can still order and pay on their phones, but staff may not be able to accept or finish those orders, so they may not reach the kitchen. At a table that pays at the end nobody pays per round: its rounds may not send at all, and it still pays at the end.":
    "堂食客人还能在手机上点餐付款，但员工可能无法接单或完成这些订单，所以它们可能到不了厨房。最后一起付（吃完再付）的桌不是每轮先付：他们点的菜可能根本发不出去，结账仍然在最后。",
  "At tables that pay before each round, unpaid rounds are not cancelled automatically and a manager cannot cancel them. They stay open and keep their ingredients set aside, so dishes can show as sold out to other guests, and the table cannot be closed for the next party. At a table that pays at the end, only a round waiting for staff is affected: it can be sent to the kitchen but not cancelled.":
    "每轮先付的桌，未付款的轮次不会自动取消，经理也取消不了。它们一直开着并占用配料，其他客人可能看到菜品售罄，这张桌子也无法关闭、接待下一桌。最后一起付（吃完再付）的桌，只有等员工处理的轮次受影响：可以发给厨房，但取消不了。",
  "Guests at a table who pay round by round can still pay for another round on their phones, but that round may not reach the kitchen. First rounds, and tables that pay at the end, are not affected.":
    "每轮先付的桌还能在手机上为追加轮次付款，但这一轮可能到不了厨房。第一轮和最后一起付（吃完再付）的桌不受影响。",
  "This store does not offer pickup now, so guests and staff are not affected. If pickup were turned on, pickup orders would not go through.":
    "这家店现在不提供自取，客人和员工不受影响。如果开启自取，自取订单将无法接收。",
  "This store does not offer dine-in now, so guests and staff are not affected. If dine-in were turned on, table orders would not go through.":
    "这家店现在不提供堂食，客人和员工不受影响。如果开启堂食，堂食订单将无法接收。",
  "The Store's published settings could not be read, so no new order can be priced, online or at the counter. Orders already paid are not affected.":
    "读取不到门店已发布的设置，所以线上和柜台的新订单都无法计价。已付款的订单不受影响。",
  "The tax settings published in Store setup are not the ones this store is set up to charge, so no new order can be priced, online or at the counter. Orders already paid are not affected.":
    "“门店设置”里发布的税务设置和这家门店应收的税不一致，所以线上和柜台的新订单都无法计价。已付款的订单不受影响。",
  "{count} differences between the store's records and the payment provider are still open (oldest {duration} ago). A difference can be one payment or a business day's totals.":
    "门店记录和支付服务商之间还有 {count} 项差异没有处理（最早的在{duration}前）。差异可能是一笔付款，也可能是某个营业日的总额。",
  "{count} settlement problems are still open (oldest {duration} ago).":
    "还有 {count} 个结算问题没有处理（最早的在{duration}前）。",
  "The scheduled backup failed at the {stage} step. It will retry automatically ({count} tries left today).":
    "定时备份在“{stage}”这一步失败了。系统会自动重试（今天还剩 {count} 次）。",
  "The scheduled backup failed at the {stage} step. No more automatic tries today.":
    "定时备份在“{stage}”这一步失败了。今天不会再自动重试。",
  "No successful backup has been recorded for this store yet.": "这家门店还没有成功备份的记录。",
  "The newest successful backup is {duration} old. If the server failed now, recent orders and payments could be lost.":
    "最近一次成功备份是在{duration}前。如果服务器现在出故障，最近的订单和付款可能会丢失。",
  "The automatic restore check of the newest backup failed, so it may not be usable.":
    "最新备份的自动恢复检查没有通过，这份备份可能用不了。",
  "The encrypted copy of the newest backup could not be written to the off-site location. The local backup is fine.":
    "最新备份的加密副本没能写入异地位置。本地备份没有问题。",
  "Guests and staff devices will refuse to open the store pages.":
    "客人和员工的设备会拒绝打开门店页面。",
  "It expires in {duration}. After that, guests and staff devices will refuse to open the store pages.":
    "还有{duration}到期。到期后，客人和员工的设备会拒绝打开门店页面。",
  "Guests cannot order and staff cannot use the store screens until it is renewed.":
    "续期之前，客人无法点单，员工也无法使用门店页面。",
  "It expires in {duration}. After that, guests cannot order and staff cannot use the store screens.":
    "还有{duration}到期。到期后，客人无法点单，员工也无法使用门店页面。",
  "{disks}. When it fills, orders and backups stop.": "{disks}。空间用完后，订单和备份都会停止。",
  "The system could not read {sources}. Problems there would not be reported.":
    "系统读取不到{sources}。这些地方出问题也不会有提醒。",
  "{channels} alerts have failed for {duration}. The Owner may not be told about problems.":
    "{channels}提醒已失败{duration}。店主可能收不到问题通知。",
  // Payment and refund pages (2026-11-04).
  "({position} of {count})": "（第 {position} 份，共 {count} 份）",
  "A refund can be requested once this payment is paid.": "这笔付款完成后才能申请退款。",
  "A refund of {amount} is being made; nothing more can be refunded until it finishes.":
    "有一笔 {amount} 的退款正在处理，处理完之前不能再退款。",
  "Already in a refund": "已在退款中",
  "Already refunded in full when the round was cancelled: {items}.":
    "取消这一轮时已全额退款：{items}。",
  "An owner or finance member who is not you must approve this refund in person. First confirm it is you; your verification lasts 15 minutes.":
    "这笔退款必须由你以外的店主或财务人员当面批准。请先确认是你本人，验证有效期 15 分钟。",
  "Answer checked. The customer's receipt stays as it was; no new one was needed.":
    "已查看回复。顾客的收据不变，不需要新收据。",
  "Answer checked. The refund receipt is ready for the customer.":
    "已查看回复。顾客的退款收据已生成。",
  "Answer checked.": "已查看回复。",
  "Approved — refund it on the card machine and record it": "已批准 — 请在刷卡机上退款并记录",
  "Approved, not sent yet": "已批准，尚未发送",
  "Approved, not sent yet. The approver sends it from Approvals; it is never sent twice.":
    "已批准，尚未发送。由批准人在“审批”页发送，不会重复发送。",
  "Back to order": "返回订单",
  "Being refunded": "退款中",
  "Card-machine refund recorded: {amount} refunded on the card machine at {time}.":
    "刷卡机退款已记录：{time} 在刷卡机上退款 {amount}。",
  "Check refund result and receipt": "查看退款结果和收据",
  "Check the card provider's answer again": "再次查看发卡方回复",
  "Check whether it was recorded": "查看是否已记录",
  "Checking refunds is not set up for this store. Contact BOP support.":
    "本店尚未开通退款查询。请联系 BOP 支持。",
  "Checking the card provider's answer…": "正在查看发卡方回复…",
  "Choose at least one item to refund.": "请至少选择一项要退的菜品。",
  "Choose the reason for this refund.": "请选择退款原因。",
  "Confirm your sign-in, then continue sending this refund. Nothing was sent twice.":
    "请先确认登录，再继续发送这笔退款。不会重复发送。",
  "Continue sending this refund with the button further down the page.":
    "请用本页下方的按钮继续发送这笔退款。",
  "Continue sending this refund": "继续发送这笔退款",
  "Declined by an owner": "已被店主拒绝",
  "Declined by you": "已被你拒绝",
  "Declined by {name}": "已被{name}拒绝",
  "Describe what happened. Do not include card numbers or health details.":
    "请说明发生了什么。不要填写卡号或健康信息。",
  "Details of request {value}": "申请 {value} 的详情",
  "Explain the reason in a short note (up to 200 characters).":
    "请用简短备注说明原因（不超过 200 字）。",
  Failed: "失败",
  "I confirm sending this {amount} refund to the customer's original payment method":
    "我确认把这笔 {amount} 退款发送到顾客原付款方式",
  "I confirm the selected quantities, reason and {amount} refund.":
    "我已核对所选数量、原因和退款金额 {amount}。",
  "I confirm the selected quantities, reason and {amount} request.":
    "我已核对所选数量、原因和申请金额 {amount}。",
  "It is not confirmed that the card provider received this refund. Continue sending this refund: the same refund is reused and the customer is never refunded twice. If the card provider or the internet is down, the refund stays recorded here as not sent: open this order again once it is back and send it then.":
    "尚未确认发卡方是否收到这笔退款。请继续发送：系统会沿用同一笔退款，顾客不会被退两次。如果发卡方或网络中断，这笔退款会在这里保留为“尚未发送”，恢复后再打开这笔订单发送。",
  "Loading payment…": "正在加载付款…",
  "Needs owner approval": "需要店主批准",
  "No refund requests on this order yet.": "这笔订单还没有退款申请。",
  "No slip reference was entered.": "未填写签购单参考号。",
  "Not charged, so not refundable: {items}.": "未收款，无法退款：{items}。",
  "Not confirmed yet": "尚未确认",
  "Not known": "未知",
  "Not recorded: this refund needs an owner's approval first, or it was already recorded. Refresh the requests to see where it stands.":
    "未记录：这笔退款需要先经店主批准，或已经记录过。请刷新申请查看进度。",
  "Note for the approver (required, up to 200 characters)": "给批准人的备注（必填，不超过 200 字）",
  "Nothing is left to refund on this payment.": "这笔付款已没有可退的金额。",
  "One less of {item}": "{item}减一份",
  "One more of {item}": "{item}加一份",
  "Only a store manager or an owner can record this refund. Ask them to record it after the refund on the card machine.":
    "只有店长或店主可以记录这笔退款。请在刷卡机上退款后，让他们来记录。",
  "Only a store manager records refund requests. To approve or decline a refund:":
    "只有店长可以记录退款申请。要批准或拒绝退款，请：",
  "Only a store manager records refund requests. You can follow these refunds here. To approve or decline one:":
    "只有店长可以记录退款申请。你可以在这里查看这些退款。要批准或拒绝，请：",
  "Open Approvals": "打开“审批”页",
  "Owner approval needed": "需要店主批准",
  "Paid on the store's card machine. After the request is recorded and approved, refund this amount on that machine and record it under the request.":
    "这笔款是在门店刷卡机上付的。申请记录并批准后，请在那台刷卡机上退这笔金额，再到申请下记录。",
  "Paid on the store's card machine. After the request is recorded, refund this amount on that machine and record it under the request.":
    "这笔款是在门店刷卡机上付的。申请记录后，请在那台刷卡机上退这笔金额，再到申请下记录。",
  "Paid on the store's card machine. Recording this request does not refund anything yet: once it is approved, a manager or the owner refunds it on the card machine and records it on the payment page.":
    "这笔款是在门店刷卡机上付的。记录这笔申请还不会退款：批准后，由店长或店主在刷卡机上退款，并在付款页记录。",
  "Paid on the store's card machine. Recording this request does not refund anything yet: a manager or the owner refunds it on the card machine and records it on the payment page.":
    "这笔款是在门店刷卡机上付的。记录这笔申请还不会退款：由店长或店主在刷卡机上退款，并在付款页记录。",
  "Paid on the store's card machine. Its refunds are made on that machine and recorded here; they count on the day they are made.":
    "这笔款是在门店刷卡机上付的。退款要在那台刷卡机上办理，再到这里记录，并计入办理当天。",
  "Paid, refund pending": "已付款，退款处理中",
  "Partly refunded": "部分退款",
  "Partly refunded, refund pending": "部分退款，退款处理中",
  "Payment amounts could not be shown. Refresh to try again.": "无法显示付款金额。请刷新重试。",
  "Payment summary": "付款概况",
  "Payment {value}:": "付款 {value}：",
  "Record refund request": "记录退款申请",
  "Record request for owner approval": "记录申请，等待店主批准",
  "Record the {amount} card-machine refund": "记录 {amount} 刷卡机退款",
  "Recorded, not sent yet": "已记录，尚未发送",
  "Recording refund…": "正在记录退款…",
  "Recording this request does not refund anything yet: it is sent once approved.":
    "记录这笔申请还不会退款：批准后才会发送。",
  "Recording this request does not refund anything yet: a manager or the owner sends it from Approvals.":
    "记录这笔申请还不会退款：由店长或店主在“审批”里发出。",
  "Refresh payment amounts": "刷新付款金额",
  "Refresh payment": "刷新付款",
  "This contact was already removed. The order and payment are not changed.":
    "这个联系方式已经删除过了。订单和付款不受影响。",
  "This guest gave no contact on this order, so there was nothing to remove.":
    "这位客人在这笔订单上没有留联系方式，没有需要删除的内容。",
  "Add the store's phone number": "添加门店电话",
  "So pickup guests can reach you about allergies or their order.":
    "方便自取客人就过敏或订单问题联系你。",
  "Add phone number": "添加电话",
  "Setup step": "设置步骤",
  "The store has a phone number for pickup guests, or does not offer pickup.":
    "门店有供自取客人联系的电话，或不提供自取。",
  "This setup offers pickup, and pickup guests call the store about allergies or their order. Add the store's phone number in Store details, or take pickup out of the services this setup offers.":
    "这份设置提供自取，自取客人要打电话问门店过敏或订单的事。请在“门店资料”里添加门店电话，或在这份设置的服务方式里去掉自取。",
  "This setup offers pickup, and pickup guests call the store about allergies or their order, so it was not sent. Add the store's phone number in Store details, or take pickup out of the services this setup offers, then send it again.":
    "这份设置提供自取，自取客人要打电话问门店过敏或订单的事，所以没有送审。请在“门店资料”里添加门店电话，或在这份设置的服务方式里去掉自取，然后再送审。",
  "Pickup guests call the store about allergies or their order, so pickup needs the store's phone number. Enter it above, or untick Pickup, then press the button again.":
    "自取客人要打电话问门店过敏或订单的事，所以提供自取需要门店电话。请在上面填写电话，或取消勾选“自取”，然后再按一次按钮。",
  "Phone number (needed while the store takes pickup orders)": "电话号码（门店接自取订单时必填）",
  "Pickup guests call this number about allergies or their order. Add a phone number, or turn pickup off in Store features first.":
    "自取客人会打这个电话说过敏或订单的事。请填写电话号码，或先在门店功能里关闭自取。",
  "Pickup guests need a phone number to reach the store. Add it in Store setup, Store details, then turn pickup on.":
    "自取客人需要电话才能联系门店。请先在门店设置的“门店资料”里添加电话，再打开自取。",
  "This payment belongs to another store. Switch to that store to refund it.":
    "这笔付款不属于当前门店，请切换到下单的门店再退款。",
  "Your role can't refund payments. Ask the owner or a manager.":
    "你的角色不能退款，请找店主或店长。",
  "Refresh refund requests and items": "刷新退款申请和菜品",
  "Refresh request {value}": "刷新申请 {value}",
  "Refund everything fills this payment's items only. Items paid another way are refunded from their own payment page.":
    "“全部退款”只填入这笔付款的菜品。其他方式付的菜品请到各自的付款页退款。",
  "Refund everything": "全部退款",
  "Refund items paid on the card machine separately: choose only items from that one payment.":
    "刷卡机付的菜品要单独退款：请只选择同一笔付款的菜品。",
  "Refund requests": "退款申请",
  "Refund result": "退款结果",
  "Refund {amount} on the store's card machine to the card the customer paid with, then record it here.":
    "请在门店刷卡机上向顾客付款所用的卡退款 {amount}，然后在此记录。",
  "Refunded at (store time, from the slip)": "退款时间（门店时间，以签购单为准）",
  "Refunded earlier, while the system was unreachable": "之前系统连不上时已退款",
  "Refunded on the card machine": "已在刷卡机上退款",
  "Refunded to the customer's original payment method as soon as you confirm. The card provider's answer is shown here.":
    "确认后马上退回顾客原付款方式，发卡方的回复会显示在这里。",
  "Refunded {amount} on the store's card machine": "已在门店刷卡机上退款 {amount}",
  "Refunded {total} to the customer's original payment method.":
    "已将 {total} 退回顾客原付款方式。",
  "Refunds on this order": "这笔订单的退款",
  "Refunds to make on the card machine": "需要在刷卡机上办理的退款",
  "Request a refund": "申请退款",
  "Request recorded for {total}. Nothing is refunded yet. You run this business alone: open Approvals and approve it yourself after confirming it is you; it is sent once approved.":
    "已记录 {total} 的申请，还没有退款。这家店由你一人经营：请打开“审批”页，确认是你本人后自行批准，批准后才会发送。",
  "Request recorded for {total}. Nothing is refunded yet: it is sent once the owner approves it. Ask the owner to open Approvals on this device or theirs. If more than 15 minutes pass after your verification, you'll be asked to verify again here.":
    "已记录 {total} 的申请，还没有退款：店主批准后才会发送。请店主在这台或自己的设备上打开“审批”页。如果验证后超过 15 分钟，需要在这里重新验证。",
  "Request recorded for {total}. Now refund it on the store's card machine and record it under the request above.":
    "已记录 {total} 的申请。请现在到门店刷卡机上退款，再到上方的申请下记录。",
  "Request result unknown. Keep this page open and retry the same request; do not start another refund.":
    "申请结果未知。请不要关闭本页，重试同一笔申请，不要另外发起退款。",
  "Request {value}": "申请 {value}",
  "Requested {requested}; refunded {refunded}; being refunded {pending}.":
    "申请 {requested}；已退 {refunded}；退款中 {pending}。",
  "Retry same refund request": "重试同一笔退款申请",
  "Retry the same check": "重试同一次查询",
  "Review refund": "核对退款",
  "Review this refund": "核对这笔退款",
  "Send refund": "发送退款",
  "Send {amount} refund": "发送 {amount} 退款",
  "Sending to the card provider…": "正在发送给发卡方…",
  "Sent — waiting for the card provider's answer": "已发送 — 等待发卡方回复",
  "Sent — waiting for the card provider's answer. The {amount} stays set aside until it answers; check again later.":
    "已发送 — 等待发卡方回复。回复前 {amount} 会保留不动，请稍后再查看。",
  "Sent — waiting for the card provider's answer. {total} stays set aside until it answers; the request above shows the result.":
    "已发送 — 等待发卡方回复。回复前 {total} 会保留不动，结果会显示在上方的申请里。",
  "Service charge tax": "服务费税",
  "Show details of request {value}": "查看申请 {value} 的详情",
  "Showing the latest {shown} of {total}.": "显示最近 {shown} 笔，共 {total} 笔。",
  "Slip reference: {slipReference}.": "签购单参考号：{slipReference}。",
  "Start a refund": "发起退款",
  "Start another refund request": "再发起一笔退款",
  State: "状态",
  "The amount being refunded stays set aside until the refund finishes, so it cannot be refunded twice. The refund receipt is ready once it is refunded.":
    "退款中的金额会保留到退款完成，不会被退两次。退款完成后才有退款收据。",
  "The card machine's refund slip is the customer's receipt.":
    "刷卡机打印的退款签购单就是顾客的收据。",
  "The check did not finish. Keep this page open and retry the same check.":
    "查询没有完成。请不要关闭本页，重试同一次查询。",
  "The customer's digital receipt now shows the refund.": "顾客的电子收据现已显示这笔退款。",
  "The digital receipt could not be updated yet; record it again later to retry (the refund is not counted twice).":
    "电子收据暂时无法更新；请稍后再记录一次重试（退款不会重复计算）。",
  "The refund request is recorded but was not sent: it changed on another screen. Check where the request stands before sending.":
    "退款申请已记录，但没有发送：它在其他页面上有变动。请先查看申请进度再发送。",
  "The refund request is recorded but was not sent: sending refunds is not set up for this store. Contact BOP support.":
    "退款申请已记录，但没有发送：本店尚未开通发送退款。请联系 BOP 支持。",
  "The refund request is recorded, but getting it ready to send was not confirmed. Nothing has been sent to the card provider. Continue sending this refund: it is never sent twice.":
    "退款申请已记录，但尚未确认是否准备好发送。还没有发送给发卡方。请继续发送这笔退款，不会重复发送。",
  "The refund request result is unknown. Retry the same request; do not start another refund.":
    "退款申请结果未知。请重试同一笔申请，不要另外发起退款。",
  "The refund request was not recorded.": "退款申请没有记录。",
  "The refund was not sent: sending refunds is not set up for this store. Contact BOP support.":
    "退款没有发送：本店尚未开通发送退款。请联系 BOP 支持。",
  "The refund was recorded, but this list could not be updated. Select Refresh.":
    "退款已记录，但这个列表没能更新。请点“刷新”。",
  "The refund was sent to the card provider, but its answer could not be checked yet. The amount stays set aside until it answers. Check again.":
    "退款已发送给发卡方，但暂时查不到回复。回复前这笔金额会保留不动。请再查看一次。",
  "The refund was sent. Confirm your sign-in, then check the card provider's answer again.":
    "退款已发送。请先确认登录，再查看发卡方回复。",
  "The request stays recorded. See above where it stands.": "申请仍然有效。进度见上方。",
  "The request was recorded. See above where it stands and what to do next.":
    "申请已记录。进度和下一步见上方。",
  "This order has no items to refund.": "这笔订单没有可退的菜品。",
  "This refund covers {payments} of this order.": "这笔退款涉及这笔订单的 {payments}。",
  "This request does not show in the records, so its result is still unknown. Retry the same request.":
    "记录里还没有这笔申请，结果仍然未知。请重试同一笔申请。",
  "This request was already recorded; nothing repeated. ": "这笔申请之前已记录，没有重复。",
  // b76 (v15 b75 live, 390): short enough for the payment summary's column on a phone.
  "To refund on the card machine": "待刷卡机退款",
  "Updating payment amounts…": "正在更新付款金额…",
  "Verify with your authenticator": "用验证器确认",
  "Waiting for an owner or finance member to approve this refund in person. It is sent once approved.":
    "等待店主或财务人员当面批准这笔退款，批准后才会发送。",
  "Waiting for owner approval": "等待店主批准",
  "What to refund": "要退的菜品",
  "Within the last 3 days, after the refund was requested. It counts on the day it was made.":
    "须在最近 3 天内、且在申请退款之后。计入实际退款当天。",
  "You run this business alone, so you can approve this refund yourself on the Approvals page after confirming it is you. First confirm it is you; your verification lasts 15 minutes.":
    "这家店由你一人经营，确认是你本人后可以在“审批”页自行批准这笔退款。请先确认是你本人，验证有效期 15 分钟。",
  "{amount} to refund on the card machine once an owner approves it.":
    "店主批准后，需在刷卡机上退款 {amount}。",
  "{left} of {total} left to refund": "可退 {left} 份，共 {total} 份",
  "{reason}. Nothing was refunded; you can request again.": "{reason}。没有退款，可以重新申请。",
  Alcohol: "酒水",
  "Alcohol at tables": "堂食售酒",
  "Turn this on only if the store holds a valid liquor sales licence and staff who take orders or serve alcohol have completed Smart Serve. Dishes marked as containing alcohol can then be ordered at tables from 9 am to 2 am; they are never sold for pickup.":
    "只有门店持有有效酒牌、接单和上酒的员工都完成 Smart Serve 培训后才能开启。开启后，标为含酒精的菜品可在 9:00 至次日 2:00 堂食点单，不支持自取。",
  "Whether this dish contains alcohol could not be read.": "读取不到这道菜是否含酒精。",
  "Contains alcohol": "含酒精",
  "Sold only at tables, from 9 am to 2 am, and only while Alcohol at tables is on in Store features. Guests see that they must be 19 or older, and staff see a reminder to check ID.":
    "只能堂食，9:00 至次日 2:00 供应，且门店功能里“堂食售酒”已开启。顾客会看到须年满 19 岁，员工会看到查验证件的提醒。",
  "Alcohol: check ID if the guest looks under 19": "酒水：顾客看起来未满 19 岁请查验证件",
  "A size's code can't be changed once it is saved. Its name can.":
    "规格保存后代码不能修改，名称可以随时改。",
  "Not on a menu": "不在菜单上",
  "Has alcohol · check ID, then Accept": "有酒水 · 先查证件，再接单",
  "Large order · check it, then Accept": "大单 · 看一下再接单",
  "Large order · {count} items · check it, then Accept": "大单 · {count} 份 · 看一下再接单",
  "Stock changed · check the items": "库存有变 · 看一下这些菜",
  "Store was paused or closed · check, then Accept": "门店当时暂停或已打烊 · 看一下再接单",
  "Kitchen screen was off · turn it on, then Accept": "厨房屏幕当时没开 · 打开后再接单",
  "Paid before automatic sending was turned on": "打开自动送厨房之前付的款",
  "Paid over 30 minutes ago · check with the guest": "付款已超过 30 分钟 · 先问一下客人",
  "Not sent automatically · check the order": "没有自动送厨房 · 看一下这张单",
  "The kitchen hasn't touched anything for {minutes} min and {count} paid orders are waiting · check the kitchen screen":
    "厨房已经 {minutes} 分钟没动过，有 {count} 张已付款的单在等 · 看一下厨房屏幕",
  "{count} paid orders did not reach the kitchen · make them from the order details and tap Making it by hand, or tap Can't make it to refund what they paid":
    "{count} 张已付款的单没到厨房 · 按订单详情来做并点“正在手工做”，或点“做不了”退还客人付的钱",
  "Saved. Paid orders now go straight to the kitchen.": "已保存。已付款的订单现在直接进厨房。",
  "Saved. Paid orders wait for Accept on Orders again.": "已保存。已付款的订单又要在订单页接单了。",
  "Paid orders": "已付款的订单",
  "Send paid orders straight to the kitchen": "已付款的订单直接进厨房",
  "A paid order goes to the kitchen screen at once. It waits on Orders for Accept when the store is paused or closed, no kitchen screen has been open for 3 minutes, or the order has alcohol or is very large.":
    "已付款的订单马上到厨房屏幕。门店暂停或打烊、厨房屏幕已经 3 分钟没开、单里有酒水或单子很大时，会留在订单页等人接单。",
  "Keep the kitchen screen on with sound, and tap a step on each ticket. A pickup the kitchen screen never marks is refunded 30 minutes after it was sent, unless someone taps Making it by hand on Orders. If you can't make one, tap Can't make it on Orders to refund what they paid.":
    "厨房屏幕要开着并打开声音，每张单都要点一下步骤。自取单如果厨房屏幕一直没点，送出 30 分钟后会自动退款，除非有人在订单页点“正在手工做”。做不了的单，在订单页点“做不了”退还客人付的钱。",
  "Save paid orders": "保存已付款订单设置",
  "Paid orders now wait for Accept on Orders.": "已付款的订单现在要在订单页接单。",
  "Paid orders go straight to the kitchen": "已付款的订单直接进厨房",
  Seen: "看到了",
  "Yes, turn off": "确定关闭",
  "Keep it on": "继续开着",
  "Someone else changed this just now. Check it again.": "刚才有人改过了，请再看一下。",
  "Cancelled. It was already refunded in full, so nothing more was refunded. The guest is told.":
    "已取消。之前已经全额退过款，这次没有再退钱。客人会收到通知。",
  "Cancelled. Refund {amount} on the card machine. The guest is told.":
    "已取消。请在刷卡机上退 {amount}。客人会收到通知。",
  "Cancelled. It was refunded on the card machine. The guest is told.":
    "已取消。已在刷卡机上退款。客人会收到通知。",
  "Cancelled. {amount} was refunded on the card machine. The guest is told.":
    "已取消。已在刷卡机上退了 {amount}。客人会收到通知。",
  "Cancelled. Refund what was left of the payment on the card machine. The guest is told.":
    "已取消。请在刷卡机上退还付款剩下的部分。客人会收到通知。",
  "Cancelled. What was left of the payment was refunded to the card they paid with. The guest is told, and the items go back to stock.":
    "已取消。付款剩下的部分已退到客人付款的卡上。客人会收到通知，菜品库存已退回。",
  "Cancelled. Refund pending: what was left of the payment, to the card they paid with. The guest is told, and the items go back to stock.":
    "已取消。退款处理中：付款剩下的部分会退到客人付款的卡上。客人会收到通知，菜品库存已退回。",
  "Cancelled. Refunded {amount}, what was left of the payment, to the card they paid with. The guest is told, and the items go back to stock.":
    "已取消。已把付款剩下的 {amount} 退到客人付款的卡上。客人会收到通知，菜品库存已退回。",
  "Cancelled. Refunded {amount} to the card they paid with. The guest is told, and the items go back to stock.":
    "已取消。已退 {amount} 到客人付款的卡上。客人会收到通知，菜品库存已退回。",
  "Cancelled. Refund pending: {amount}, what was left of the payment, to the card they paid with. The guest is told, and the items go back to stock.":
    "已取消。退款处理中：付款剩下的 {amount} 会退到客人付款的卡上。客人会收到通知，菜品库存已退回。",
  "Cancelled. Refund pending: {amount} to the card they paid with. The guest is told, and the items go back to stock.":
    "已取消。退款处理中：{amount} 会退到客人付款的卡上。客人会收到通知，菜品库存已退回。",
  "They are told why. Your name is recorded.": "会告诉客人原因。会记下你的名字。",
  "Cancel without a refund": "取消，不退钱",
  "The kitchen has started it, so it can't be undone here. Ask a manager.":
    "厨房已经开始做了，这里不能退。请找经理。",
  "This order just changed. Check it again.": "这张单刚有变化，请再看一下。",
  "Not done. Check the connection and try again.": "没有办成。检查网络后再试。",
  "You can't do this. Ask a manager.": "你没有这个权限，请找经理。",
  "It isn't known whether this went through. Try again: it is only done once.":
    "不确定是否办成。请再试一次：只会办一次。",
  "Can't make it · refund": "做不了 · 退款",
  "Can't make order {orderNumber}": "{orderNumber} 号单做不了",
  "The guest gets a full refund, tip included, to the card they paid with, and is told why. Your name is recorded.":
    "客人会全额退款（含小费）到付款的卡上，并收到原因。会记下你的名字。",
  "Refunding…": "退款中…",
  "Refund in full": "全额退款",
  "Keep the order": "保留这张单",
  "Ordering paused until {time}": "点单已暂停，到 {time}",
  Resume: "恢复",
  "Guests can't order while paused. Orders already paid still come in.":
    "暂停时客人不能点单。已付款的单仍会进来。",
  "Pause ordering": "暂停点单",
  "Paid orders now come straight here. Sound is off, so nobody will hear them.":
    "已付款的订单现在直接到这里。声音关着，没人听得到。",
  "Tap to turn it on": "点这里打开",
  "Paid, needs a person": "已付款，需要人来处理",
  "Accept on Orders": "去订单页接单",
  "Ask someone at the counter to accept it on Orders.": "请前台的同事在订单页接单。",
  "Ask someone at the counter to accept them on Orders.": "请前台的同事在订单页接单。",
  "Sign in to check.": "请登录后查看。",
  "Ask someone at the counter to check Orders.": "请前台的同事看一下订单页。",
  "Sign in to accept it.": "请登录后接单。",
  "Sign in to accept them.": "请登录后接单。",
  "Sign in and tap Making it by hand on Orders if it is being made.":
    "如果正在做，请登录后在订单页点“正在手工做”。",
  "Ask someone at the counter to tap Making it by hand on Orders if it is being made.":
    "如果正在做，请前台的同事在订单页点“正在手工做”。",
  "Tap a step on the ticket on the kitchen screen, or sign in and tap Making it by hand on Orders.":
    "在厨房屏幕上点一下这张单的步骤，或登录后在订单页点“正在手工做”。",
  "Tap a step on the ticket on the kitchen screen.": "在厨房屏幕上点一下这张单的步骤。",
  "Tap a step on the ticket to keep it.": "点一下这张单的步骤，就不会退款。",
  "Last checked at {time}.": "最后查看时间 {time}。",
  "Last checked at {time}, before this screen signed out.":
    "最后查看时间 {time}，是在这个屏幕退出登录之前。",
  "Orders about to be refunded": "即将自动退款的订单",
  "Paid orders waiting to be accepted": "已付款、等待接单的订单",
  "Making it by hand on Orders": "去订单页点“正在手工做”",
  "Accepted automatically · sent {minutes} min ago": "已自动接单 · {minutes} 分钟前送厨房",
  "Accepted automatically": "已自动接单",
  "Paid orders the kitchen hasn't started for {minutes} min or more: {count}":
    "已付款但厨房 {minutes} 分钟以上还没开始的单：{count}",
  "Refunded with Can't make it in the last 24 hours: {count}":
    "过去 24 小时点“做不了”退款：{count}",
  "Order {orderNumber} will be refunded automatically {when} unless the kitchen starts it.":
    "{orderNumber} 号单将在{when}自动退款，除非厨房开始做。",
  "The kitchen hasn't touched anything for {minutes} min and 1 paid order is waiting · check the kitchen screen":
    "厨房已经 {minutes} 分钟没动过，有 1 张已付款的单在等 · 看一下厨房屏幕",
  "1 paid order did not reach the kitchen · make it from the order details and tap Making it by hand, or tap Can't make it to refund what they paid":
    "1 张已付款的单没到厨房 · 按订单详情来做并点“正在手工做”，或点“做不了”退还客人付的钱",
  // DEC-PAID-ORDER-AUTO-ACCEPT (fix-up): made by hand, never reached, tonight's list.
  "The money goes back to the card they paid with, and they are told why. Your name is recorded.":
    "钱退回客人付款的那张卡，并告诉客人原因。会记下你的名字。",
  "Accepted automatically · being made by hand": "已自动接单 · 正在手工做",
  "Accepted automatically · it did not reach the kitchen screen": "已自动接单 · 没到厨房屏幕",
  "Not saved. It may have changed on another screen; this shows it as it is now.":
    "没保存。可能在别的屏幕上改过了，这里显示的是现在的状态。",
  "Order {orderNumber} · Can't make it · refunded": "{orderNumber} 号单 · 做不了 · 已退款",
  "Order {orderNumber} · refunded automatically · the kitchen never started it":
    "{orderNumber} 号单 · 厨房一直没开始，已自动退款",
  "Order {orderNumber} · made by hand · not refunded automatically":
    "{orderNumber} 号单 · 手工做 · 不自动退款",
  "Order {orderNumber} · round {sequence} · made by hand":
    "{orderNumber} 号单 · 第 {sequence} 轮 · 手工做",
  "Paid orders sent straight to the kitchen": "直接进厨房的已付款订单",
  "No kitchen screen has been open for {minutes} min and 1 paid order was sent there · open the kitchen screen":
    "厨房屏幕已经 {minutes} 分钟没开，有 1 张已付款的单送了过去 · 打开厨房屏幕",
  "No kitchen screen has been open for {minutes} min and {count} paid orders were sent there · open the kitchen screen":
    "厨房屏幕已经 {minutes} 分钟没开，有 {count} 张已付款的单送了过去 · 打开厨房屏幕",
  "Order {orderNumber} did not reach the kitchen. It will be refunded automatically {when} unless someone taps Making it by hand on Orders.":
    "{orderNumber} 号单没到厨房，{when}会自动退款，除非有人在订单页点“正在手工做”。",
  "Noted. It won't be refunded automatically. If you can't make it after all, tap Can't make it.":
    "记下了，不会自动退款。如果最后还是做不了，点“做不了”。",
  "Making it by hand": "正在手工做",
  "Noted. It no longer shows as waiting for the kitchen. If you can't make it after all, tap Can't make it.":
    "记下了，不再显示为等厨房。如果最后还是做不了，点“做不了”。",
  "Something went wrong on our side. Nothing you saved is affected.":
    "我们这边出了问题。已保存的内容不受影响。",
  "Something went wrong on our side. If you just saved, open it to see whether it is there, then try again.":
    "我们这边出了问题。如果刚才在保存，请打开看看是否已经存上，然后再试一次。",
  "This screen isn't working": "这个页面暂时用不了",
  "Showing the last update.": "显示的是最后一次更新。",
  "Our system has a problem; your Wi-Fi is fine. Keep serving: paper slips for new rounds, card machine for payment. This screen keeps trying.":
    "我们的系统出了问题，你的 Wi-Fi 没有问题。请继续营业：新点的菜写纸单，付款用刷卡机。这个页面会一直重试。",
  "Our system has a problem; your Wi-Fi is fine. Cook from the paper slips the floor brings. This screen keeps trying.":
    "我们的系统出了问题，你的 Wi-Fi 没有问题。请按前厅送来的纸单做菜。这个页面会一直重试。",
  "Our system has a problem; your Wi-Fi is fine. Hand over by checking the order number and items on the guest's phone or slip. This screen keeps trying.":
    "我们的系统出了问题，你的 Wi-Fi 没有问题。交餐时请核对客人手机或小票上的单号和菜品。这个页面会一直重试。",
  "Our system has a problem; your Wi-Fi is fine.": "我们的系统出了问题，你的 Wi-Fi 没有问题。",
  "If the guest has already paid or been charged, do not charge them again; check the bill.":
    "如果客人已经付款或已被扣款，请不要再收一次；请查看账单。",
  "We couldn't confirm the result. Press again: it is never recorded twice.":
    "没能确认结果。请再按一次，不会重复记录。",
  "We couldn't confirm the result. Press the button again: it is never recorded twice.":
    "没能确认结果。请再按一次，不会重复记录。",
  "This table changed. It has been read again.": "这张桌子有变动，已重新读取。",
  "Showing the last update from {time}. Actions are paused until it is back.":
    "显示的是 {time} 的最近更新，恢复前操作暂停。",
  "Table {table}: not confirmed. Press it again: it is never recorded twice.":
    "{table} 桌：没能确认。请再按一次，不会重复记录。",
  "Your access doesn't allow this table action. Ask a manager.":
    "您的权限不能做这个桌台操作，请找经理。",
  "This didn't go through. The table has been read again: try again.":
    "这次没有办成。桌台已重新读取，请再试一次。",
  "While Tables isn't working": "桌台页面不能用时怎么做",
  "When Tables works again, for each table": "桌台页面恢复后，每桌按顺序补录",
  "Last bills seen before this stopped": "停用前最后看到的账单",
  "The move wasn't confirmed. Try again.": "没能确认换桌结果，请再试一次。",
  "The merge wasn't confirmed. Try again.": "没能确认并桌结果，请再试一次。",
  "The number of guests could not be read. Try again.": "没能读取人数，请再试一次。",
  "We couldn't confirm the number of guests was saved. Save again: it is never recorded twice.":
    "没能确认人数已保存。请再保存一次，不会重复记录。",
  "The tea wasn't changed. Try again.": "茶位没有改动，请再试一次。",
  "Couldn't check the table's open rounds. Try again.": "没能查看这桌未结的轮次，请再试一次。",
  "Couldn't check this table's orders. Try again.": "没能查看这桌的订单，请再试一次。",
  "The kitchen was not told. Try again.": "厨房没有收到通知，请再试一次。",
  "We couldn't confirm this was saved. Save again: it is never recorded twice.":
    "没能确认已保存。请再保存一次，不会重复记录。",
  "We couldn't confirm this was saved. It has been read again: check it, and press again if it isn't.":
    "没能确认已保存。已重新读取：请查看一下，如果没有存上请再按一次。",
  "Your access doesn't allow moving the host. Ask a manager.": "您的权限不能转交主持人，请找经理。",
  "The host wasn't moved. Refresh the guests and try again.":
    "主持人没有转交。请刷新客人名单后再试一次。",
  "Saving stopped part-way. What was saved stays; guests see nothing new. Save it again to finish.":
    "保存中途停止了。已保存的部分不会丢，客人看不到任何变化。请再保存一次来完成。",
  "Listing stopped part-way. New prices may already be showing to guests; the menu is not updated yet. List it again to finish.":
    "上架中途停止了。新价格可能已经显示给客人，菜单还没有更新。请再上架一次来完成。",
  "This form changed after saving stopped. Close it and open the item again to change it; nothing is lost.":
    "保存停止后这份表单又改动过。请关闭后重新打开这一项再改，已保存的内容不会丢。",
  // WP-2423 item 13 ② (Owner 2026-11-05): the platform paused this merchant's new guests.
  "Can't read whether it takes new guests": "暂时读不到是否接新客",
  "{merchant} takes new guests again.": "{merchant}已恢复接待新客人。",
  "New guests are paused at {merchant}.": "{merchant}已暂停接待新客人。",
  "Someone else changed this merchant just now. It has been read again: check it first.":
    "刚才有人改过这个商家，已重新读取，请先核对。",
  "Your support account can't pause merchants. Ask the platform owner.":
    "你的支持账号不能暂停商家，请找平台负责人。",
  "No answer. Send it again: it is never done twice.": "没有收到回复。请再发一次，不会重复执行。",
  "New guests paused since": "暂停接新客，开始于",
  "Takes new guests": "正常接待新客人",
  "Resume new guests": "恢复接新客",
  "Pause new guests": "暂停接新客",
  "Guests can scan and order at every store of {merchant} again.":
    "{merchant}的所有门店将重新允许客人扫码下单。",
  "No new guest can start at any store of {merchant}: no scan, counter order or newly seated table. Tables already seated, orders already placed and refunds carry on as usual. Nothing is hidden or deleted.":
    "{merchant}的所有门店将不能接待新客人：不能扫码点单、柜台接新单或开新桌。已入座的桌、已下的单和退款照常进行。不会隐藏或删除任何记录。",
  "Reason (the merchant's staff see this)": "原因（商家员工会看到）",
  "New guests": "新客人",
  "New guests are paused for this restaurant by the platform": "平台已暂停本店接待新客人",
  "Reason: {reason}": "原因：{reason}",
  "Guests can't scan to order, the counter can't take new orders and no new table can be opened. Tables already seated and orders already placed carry on: serve, take payment and refund as usual. Ask BOP support about it.":
    "客人不能扫码点单，柜台不能接新单，也不能开新桌。已入座的桌和已下的单照常进行：上菜、收款、退款都不受影响。有疑问请联系 BOP 支持。",
  "New guests are paused for this restaurant by the platform, so no new table can be opened. Tables already seated carry on as usual: serve, take payment and refund. Ask the owner about it.":
    "平台已暂停本店接待新客人，暂时不能开新桌。已入座的桌照常上菜、收款和退款。有疑问请问店主。",
  "New guests are paused for this restaurant by the platform, so the counter can't take a new order. Nothing was sent or charged. Orders already placed carry on as usual: prepare, hand over and refund them. Ask the owner about it.":
    "平台已暂停本店接待新客人，柜台暂时不能接新单，没有发送也没有扣款。已下的单照常制作、交付和退款。有疑问请问店主。",
  // WP-2423 M04: a paid order that did not reach the kitchen, or whose refund did not go through.
  "Sending to the kitchen…": "正在发送到厨房…",
  "Not in the kitchen yet": "还没进厨房",
  "Paid and accepted {minutes} min ago, but the kitchen hasn't received it. Make it from the dishes listed here and tell the manager.":
    "已付款，{minutes} 分钟前已接单，但厨房还没收到。请按这里列出的菜品制作，并告诉经理。",
  "The automatic refund didn't go through.": "自动退款没有完成。",
  "Press Refuse and refund to give the guest their money back in full.":
    "请点“拒单并退款”，给客人全额退款。",
  "Paid orders that need you": "需要你处理的已付订单",
  "{orders} paid but not in the kitchen, or not refunded as it should be. Open each on Orders to see what to do.":
    "{orders}已付款，但没进厨房或没有按规定退款。请在“订单”里逐一打开查看怎么处理。",
  "Needs you": "需要处理",
  "{subject} was accepted but hasn't reached the kitchen yet — make it from its dishes on Orders.":
    "{subject}已接单，但还没进厨房 — 请按订单页上的菜品制作。",
  // WP-2423 M07: a sole owner approves a staff role alone; staff roles on Approvals.
  "Someone else can now approve staff roles here, so they must approve this.":
    "现在本店还有其他人可以批准员工角色，因此需要由其批准。",
  "Sole operator is off, so someone else who holds staff role approval must approve this. If you run this business on your own, the brand owner can turn on Sole operator in Store setup.":
    "独立经营者未开启，因此需要由另一位持有员工角色批准权限的人批准。如果你独自经营，品牌所有者可以在门店设置中开启“独立经营者”。",
  "Brand, all Stores": "品牌所有门店",
  "This role can: {value}": "此角色可以：{value}",
  "The role starts after they sign in and it is approved.": "对方登录且角色获批后生效。",
  "{person} now has {role}. Approved by you alone.": "{person}已获得{role}角色。由你单独批准。",
  " · approved alone (sole operator)": " · 单独批准（独立经营者）",
  "Assign role (takes effect once approved)": "分配角色（批准后生效）",
  "this role": "这个角色",
  "staff role approval": "员工角色批准权限",
  "You asked for this role": "你申请了这个角色",
  "Starts after {label} accepts the invitation and the role is approved.":
    "{label}接受邀请且角色获批后生效。",
  "Staff roles waiting for you": "等待你批准的员工角色",
  "asked by you, you may approve it on your own": "由你申请，你可以自行批准",
  "asked by {name}": "{name}申请",
  "Open their page": "打开其页面",
  "Staff roles waiting for approval could not be loaded": "无法载入等待批准的员工角色",
  "Loading approvals": "正在载入待批准事项",
  "Checking staff roles waiting for approval…": "正在检查等待批准的员工角色…",
  "No staff role is waiting for your approval.": "没有等待你批准的员工角色。",
  "Submitting sends this role to another administrator who approves roles.":
    "提交后，这个角色会交给另一位有角色批准权的管理员批准。",
  "A custom role cannot be approved by the person who made it, even with Sole operator on. If nobody else at your business approves roles, give staff one of the ready-made roles instead: with Sole operator on, you can approve those on your own on the person's page.":
    "自定义角色不能由创建者本人批准，即使开启了“独立经营者”也不行。如果你的商家没有其他人能批准角色，请给员工分配一个现成的模板角色：开启“独立经营者”后，你可以在员工页面自行批准。",
  "See the ready-made roles": "查看现成的模板角色",
  "Open staff": "打开员工列表",
  "Staff roles waiting for approval": "等待批准的员工角色",
  "Staff roles could not be counted": "无法统计员工角色",
  "{count} waiting; staff roles could not be counted": "{count} 项等待中；无法统计员工角色",
  // WP-2423 (v15 fabf0261): a paper paid-at corrected where it was refused, and checked for its day.
  "{date} is not today. Check the date on the paper slip: the payment counts on the day it was paid.":
    "{date} 不是今天。请核对纸质单据上的日期：这笔付款会记在付款当天。",
  "Within the last 3 days. If the time was wrong, correct it here and record again.":
    "须在最近 3 天内。时间填错了就在这里改正，然后再记录一次。",
  "That paid-at time is more than 30 minutes before this table's last round was ordered in the system. A table pays after it orders: check the time on the paper slip and enter it again.":
    "这个付款时间比本桌最后一轮在系统里点单的时间早了 30 分钟以上。客人是点完单才付款的：请核对纸质单据上的时间后重新填写。",
  "This is before this table's last round was ordered in the system ({at}). A card machine's clock can be a few minutes off: check the time on the slip before you confirm.":
    "这个时间早于本桌最后一轮在系统里点单的时间（{at}）。刷卡机的时钟可能差几分钟：确认前请核对单据上的时间。",
  "Paid at": "付款时间",
  "Orders cancelled and refunded in full · {orders}": "已取消并全额退款的订单 · {orders}",
  "Orders cancelled or rejected and refunded in full · {orders}":
    "已取消或拒单并全额退款的订单 · {orders}",
  "({amount} with tax)": "（含税 {amount}）",
  "Points used · {dishes}": "积分抵扣 · {dishes}",
  "Tax after refunds": "退款后税额",
  "sold out": "售罄",
  "store mistake": "门店失误",
  "duplicate order": "重复下单",
  "guest asked": "客人要求",
  refunded: "已退款",
  "refund in progress": "退款处理中",
  "not refunded yet": "尚未退款",
  "Guest cancelled": "客人取消",
  "Cancelled by staff": "员工取消",
  "Not accepted in time": "未及时接单",
  "refunded automatically": "已自动退款",
  "Paid after the order had closed": "订单关闭后才付款",
  // Batch 58 (v15 b57 live, "4:09 经办你"): who did it, said as a sentence.
  "{time} by {person}": "{time} 由{person}经办",
  "Can still be refunded": "还可退",
  "Hand over {cash} (rounded to 5¢)": "交给客人 {cash}（按 5 分取整）",
  "incl. tax": "（含税）",
  "by {person}, {time}": "由{person}经办，{time}",
  "Merged into another table · paid there": "已并入另一桌 · 在那里付清",
  "Merged into another table · on that bill": "已并入另一桌 · 记在那张账单上",
  "Merged into {table} · paid there": "已并入 {table} · 在那里付清",
  "Merged into {table} · on that bill": "已并入 {table} · 记在那张账单上",
  "Paid {amount} here": "此处已付 {amount}",
  "Orders cancelled or rejected and refunded in full": "已取消或拒单并全额退款的订单",
  "The day-end settlement counts these payments and their refunds": "日结仍计入这些付款及其退款",
  "Settlement also counts {orders} ({amount}) taken and given back the same day, which this report lists apart, so its taken and refunded each read {amount} more.":
    "结算还算进了当天收款又全部退回的 {orders}（{amount}），本报表把它们另外列出，所以结算的实收和退款都多 {amount}。",
  "Waiting for your OK · not on the bill": "等你确认 · 未计入账单",
  "Waiting for your OK · not on the bill yet": "等你确认 · 尚未计入账单",
  "Waiting for your OK · send it to the kitchen or cancel it. It is never cancelled automatically.":
    "等你确认 · 请送厨房或取消。系统不会自动取消。",
  "A round is waiting for your OK and is not on this bill, so nothing was recorded. Send it to the kitchen or cancel it first. A round already served or charged is sent, never cancelled.":
    "有一轮在等你确认，尚未计入本账单，所以没有记录这笔付款。请先送厨房或取消。客人已经吃到或已付款的轮次要送厨房，不要取消。",
  "1 round is waiting for your OK and is not on this bill ({amount}). Send it to the kitchen or cancel it before taking payment.":
    "有 1 轮等你确认，尚未计入本账单（{amount}）。收款前请先送厨房或取消。",
  "{count} rounds are waiting for your OK and are not on this bill ({amount}). Send them to the kitchen or cancel them before taking payment.":
    "有 {count} 轮等你确认，尚未计入本账单（{amount}）。收款前请先送厨房或取消。",
  "A round the guests were already served or charged for (on paper during an outage too) is sent to the kitchen, so it is on the bill. Cancel only a round they did not get.":
    "客人已经吃到或已付款的轮次（包括断网时记在纸上的），要送厨房，这样才计入账单。只取消客人没有拿到的轮次。",
  "Decide the rounds waiting for your OK first": "请先处理等你确认的轮次",
  "This table has already paid. Cancel this round instead, or take a new order for it.":
    "这桌已经付款。请取消这一轮，或为它另开新单。",
  "{name}: waiting for your OK, never sent to the kitchen, nothing paid. It will be cancelled now; nothing is refunded.":
    "{name}：等你确认，未送厨房，未付款。现在将取消，无需退款。",
  // WP-2423 role presets (Owner request 2026-11-06).
  "Role changes waiting for approval could not be loaded": "等待批准的角色改动没能读取",
  "Role changes waiting for you": "等待你批准的角色改动",
  "adds {added}, removes {removed}": "增加 {added} 项、去掉 {removed} 项",
  "sent by you, you may approve it on your own": "由你提交，你可以自行批准",
  "approved, waiting to be turned on": "已批准，等待启用",
  "sent by {name}": "由{name}提交",
  "Loading roles…": "正在读取角色……",
  "This role is not available at this store.": "本店没有这个角色。",
  "This page may be out of date. Refresh before changing anything.":
    "本页可能不是最新的，请先刷新再修改。",
  "Someone changed this role meanwhile. Refresh and check it again.":
    "这期间有人改了这个角色，请刷新后重新核对。",
  "The change was refused. Nothing was changed.": "改动被拒绝，没有任何更改。",
  "Staff hold this role, or a staff role request waiting for approval would give it. Give them another role first.":
    "有员工持有这个角色，或有等待批准的员工角色申请会给出它。请先给他们换角色。",
  "Another role here already has this name. Choose another name.":
    "这里已有同名的角色，请换一个名称。",
  "You cannot approve this on your own now: someone else also approves roles, or Sole operator is off.":
    "你现在不能自行批准：还有别人能批准角色，或独立经营已关闭。",
  "Confirm it's you again (valid 15 minutes), then approve.":
    "请再次确认是你本人（15 分钟内有效），然后批准。",
  "This change gives the role something you don't hold yourself. Someone who holds it must approve.":
    "这个改动包含你自己没有的权限，需要由持有该权限的人批准。",
  "This change adds permissions you don't hold yourself, so someone who holds them must approve it.":
    "这个改动增加了你自己没有的权限，需要由持有这些权限的人批准。",
  "BOP updated this preset after the change was approved. Withdraw it and restore again, so you approve what it is now.":
    "改动批准后 BOP 更新了这个预设。请撤回后重新恢复默认，这样批准的就是现在的内容。",
  "Roles are not available": "角色暂时无法使用",
  "What this role can do ({size} ticked)": "这个角色可以做什么（已勾选 {size} 项）",
  "This role has no money or approval powers.": "这个角色没有涉及钱或审批的权限。",
  "This role can: {list}": "这个角色可以：{list}",
  "Your changes apply to the {count} staff who hold it once approved and turned on. Until then they keep what they have now.":
    "批准并启用后，改动会用在持有它的 {count} 位员工身上；在此之前他们保持现在的权限。",
  "Approved, not on yet": "已批准，尚未启用",
  "Change not made": "改动没有完成",
  "Turn on": "启用",
  "BOP updated this preset while your change was waiting. Check it and send it again.":
    "你的改动等待期间 BOP 更新了这个预设，请核对后重新提交。",
  "{name} goes back to the BOP preset: removes {removed}, adds {added}. BOP updates will apply to it again.":
    "“{name}”将恢复为 BOP 预设：去掉 {removed} 项、增加 {added} 项。之后 BOP 的更新会自动用在它上面。",
  "Permissions BOP no longer offers were left out of this draft ({count}). Nothing else of your change was altered.":
    "BOP 已停用的权限没有放进这份草稿（{count} 项），你的改动其余部分保持不变。",
  "Permissions BOP no longer offers were taken off your version ({count}). Staff with this role no longer hold them; everything else you chose stays.":
    "BOP 已停用的权限已从本店版本中去掉（{count} 项），持有这个角色的员工不再拥有；你选的其余权限保持不变。",
  "BOP updated the preset this role is based on": "BOP 更新了这个角色所基于的预设",
  "The BOP preset now also includes: {list}. Add it to your version?":
    "BOP 预设现在还包括：{list}。要加到本店的版本里吗？",
  "What the preset added": "预设新增的内容",
  "Add to my version": "加到本店版本",
  "Keep mine without it": "保持本店版本，不加",
  "Keep the brand's version without it": "保持品牌版本，不加",
  "No longer in the BOP preset: {list}. Remove it from your version?":
    "BOP 预设已不再包括：{list}。要从本店的版本里去掉吗？",
  "What the preset no longer has": "预设去掉的内容",
  "Remove from my version": "从本店版本去掉",
  "Keep mine with it": "保持本店版本，不去掉",
  "Keep the brand's version with it": "保持品牌版本，不去掉",
  "Adding or removing goes through approval like any change. Until it is on, staff keep what they have now.":
    "加上或去掉都和其他改动一样需要批准；启用前，员工保持现在的权限。",
  "Written by {by}": "由{by}编写",
  "Sent by {by}": "由{by}提交",
  "New name: {name}": "新名称：{name}",
  "Adds: {list}": "增加：{list}",
  "Takes away: {list}": "去掉：{list}",
  "No permission changes.": "权限没有变化。",
  "Applies to the {count} staff who hold {name} once approved and turned on. Until then they keep what they have now.":
    "批准并启用后，改动会用在持有“{name}”的 {count} 位员工身上；在此之前他们保持现在的权限。",
  "this role change": "这个角色改动",
  "role approval": "角色批准权",
  "Approve on my own and turn on": "自行批准并启用",
  "Someone else who approves roles must approve this change.":
    "需要由另一位能批准角色的人批准这个改动。",
  "This change adds {list}, which you don't hold yourself, so someone who holds them must approve it.":
    "这个改动增加了{list}，你自己没有这些权限，需要由持有它们的人批准。",
  "Approved by the owner alone (sole operator).": "由店主独自批准（独立经营）。",
  "Change actions": "改动操作",
  "Edit change": "修改改动",
  "Withdraw change": "撤回改动",
  "Edit role": "修改角色",
  "Edit this preset": "修改这个预设",
  "What staff with this role can do now": "持有这个角色的员工现在可以做什么",
  "Not turned on yet: nobody can be given this role until it is approved and turned on.":
    "尚未启用：批准并启用之前，不能把这个角色给任何人。",
  "Nothing yet.": "暂时没有。",
  "Brand role: changes apply at every store in the brand.": "品牌角色：改动对品牌下所有门店生效。",
  "Brand role: only the Brand Owner can change it.": "品牌角色：只有品牌所有者可以修改。",
  "The owner role always holds everything, so it cannot be edited or removed.":
    "店主角色始终拥有全部权限，不能修改或移除。",
  "Restore default": "恢复默认",
  "Bring back": "恢复使用",
  "Make a copy": "复制一份",
  "{count} staff hold this role. Give them another role first.":
    "有 {count} 位员工持有这个角色，请先给他们换角色。",
  "A staff role request waiting for approval would give this role. Decide it first.":
    "有一个等待批准的员工角色申请会给出这个角色，请先处理它。",
  "Name of the copy": "副本名称",
  "Based on {name}": "基于“{name}”",
  "Make the copy": "创建副本",
  History: "记录",
  "No decisions yet.": "还没有任何决定。",
  "BOP update": "BOP 更新",
  "Removed roles keep their history.": "移除的角色保留全部记录。",
  "New role": "新建角色",
  "Start from blank": "从空白开始",
  "A copy of {name}": "复制“{name}”",
  "Create and choose what it can do": "创建并选择它能做什么",
  "Not turned on yet": "尚未启用",
  "{count} staff": "{count} 位员工",
  "What this role can do, and changes to it": "这个角色能做什么，以及对它的改动",
  "Who can do what at this store": "本店谁可以做什么",
  "may be out of date": "可能不是最新的",
  "Roles and what they can do": "角色及其权限",
  Removed: "已移除",
  "{count} staff hold this role": "{count} 位员工持有这个角色",
  "Find a role": "查找角色",
  "Roles in use": "使用中的角色",
  "No matching roles.": "没有符合的角色。",
  "Removed roles": "已移除的角色",
  "Nobody holds these. Open one to bring it back.": "没有人持有这些角色。打开即可恢复使用。",
  "Roles waiting for approval": "等待批准的角色",
  "Standard role": "标准角色",
  "Your version of a standard role": "本店修改过的标准角色",
  "Your role": "自定义角色",
  "Change not sent yet": "改动尚未提交",
  "Change waiting for approval": "改动等待批准",
  "Change approved, not on yet": "改动已批准，尚未启用",
  "Turned on": "已启用",
  Withdrawn: "已撤回",
  "Another permission": "其他权限",
  "Give this only to someone you trust with it: it changes money, records or what guests see. Each use is recorded under their name.":
    "只给你信得过的人：它会改动钱、记录或客人看到的内容。每次使用都记在此人名下。",
  "Can let BOP support change your settings.": "可以允许 BOP 技术支持更改你的设置。",
  "Can approve roles for other staff, including what they may do with money.":
    "可以批准其他员工的角色，包括涉及钱的权限。",
  "Can take money off a bill (comp or discount). Each one is recorded under their name.":
    "可以给账单免单或打折，每一笔都记在此人名下。",
  "Can record that a table left without paying.": "可以登记客人未付离开。",
  "Can approve refunds. Money leaves your business.": "可以批准退款，钱会从店里退出去。",
  "Sees the day's takings, refunds and card terminal totals.":
    "可以看到当天收款、退款和刷卡机合计。",
  "Signing in to the back office": "登录后台",
  "Store, staff and support access": "门店、员工与技术支持访问",
  "Roles and shared tablets": "角色与共用平板",
  "What guests see": "客人看到的内容",
  "Menu and dishes": "菜单与菜品",
  "Prices, promotions and tax": "价格、促销与税",
  Stock: "库存",
  "Orders and bills": "订单与账单",
  "Pickup and hand-over": "取餐与交付",
  "Problems with orders and payments": "订单与付款问题",
  "Approval steps": "审批步骤",
  "Publishing and going live": "发布与上线",
  "Connected services": "已连接的服务",
  Photos: "图片",
  "Activity records": "操作记录",
  "Written by you": "由你编写",
  "Sent by you": "由你提交",
  // merchant-outage-recovery M01: the workspace reconnecting by itself.
  "Can't connect right now": "暂时连不上",
  "Retrying on its own. This page opens as soon as the system answers. Orders already sent stay in the system. Keep serving with paper slips if it takes more than a few minutes.":
    "正在自动重试，系统一回应这一页就会自己打开。已经发出的订单都还在系统里。如果几分钟还连不上，先用纸质点单继续营业。",
  "This device is offline": "这台设备没有联网",
  "Check the Wi-Fi. The page opens again by itself when the network is back.":
    "请检查 Wi-Fi。网络恢复后这一页会自己重新打开。",
  "Paid orders that nobody accepts in time may be refunded automatically, and this screen can't warn you while it is reconnecting. Check new orders on a screen that is still connected; if none is, follow the paper-slip steps in the store runbook.":
    "已付款的订单如果没人及时接单，可能会被自动退款，而这块屏幕在重连期间无法提醒你。请在仍然连得上的屏幕上查看新订单；如果都连不上，请按门店手册里的纸质点单步骤处理。",
  "Try now": "立即重试",
  "Last tried {time}": "上次尝试：{time}",
  "This page can't be opened": "这一页打不开",
  "The system's answer could not be read. Reload the page; if it happens again, keep serving with paper slips and tell the store's owner.":
    "系统的回应无法读取。请刷新页面；如果还是这样，先用纸质点单继续营业，并告诉店主。",
  // merchant-outage-recovery: Orders during a busy or broken spell.
  "This device is offline. The orders show by themselves as soon as the network is back.":
    "这台设备没有联网。网络一恢复，订单会自己显示出来。",
  "Orders can't be read right now. Retrying on its own; they show as soon as the connection is back.":
    "暂时读不到订单，正在自动重试，网络一恢复就会显示。",
  "New order": "新单",
  "round {sequence}": "第 {sequence} 轮",
  "Accepting…": "正在接单…",
  "Accept all {count}": "全部接单（{count}）",
  "Accepted {accepted} of {count} orders.": "已接 {accepted} 单，共 {count} 单。",
  "Accepted all {count} orders.": "{count} 单全部已接。",
  "Accepted {orders}.": "{orders} 已接单。",
  "{orders} changed since it was loaded: check it.": "{orders} 读取后有变化，请查看。",
  "{orders} changed since they were loaded: check each one.": "{orders} 读取后有变化，请逐一查看。",
  "{orders} could not be accepted here: open each one to see why.":
    "{orders} 在这里接不了单，请逐一打开看原因。",
  "{orders}: the network dropped, so tap Accept on each one again; none will be accepted twice.":
    "{orders}：网络断了，请在每一单上再按一次「接单」，不会重复接单。",
  "{orders}: the network dropped, so tap Accept on it again; it won't be accepted twice.":
    "{orders}：网络断了，请再按一次「接单」，不会重复接单。",
  "Accept is paused until the connection is back.": "网络恢复前暂时不能接单。",
  "Accept again ": "再按一次接单 ",
  "Still working; the system is busy. No need to tap again, this finishes by itself.":
    "还在处理，系统有点忙。不用再按，会自己完成。",
  "The network dropped, so this may not have gone through. Tap it again once you're connected; it won't be done twice.":
    "网络断了，这次可能没有完成。连上网后再按一次，不会重复。",
  "The network dropped, so we can't tell whether this order was accepted. Tap Accept again once you're connected; it won't be accepted twice.":
    "网络断了，不确定这单接上没有。连上网后再按一次「接单」，不会重复接单。",
  "Sound is off. New orders won't ring on this screen.": "声音已关，新订单在这块屏幕上不会响。",
  "Turn sound on": "打开声音",
  "{orders} could not be accepted here: open it to see why.":
    "{orders} 在这里接不了单，请打开看原因。",
  "The bill couldn't be read just now. Trying again by itself.": "账单暂时读不到，正在自动重试。",
  "Online pickup is full for the hour ending {time}. New online orders are turned away.":
    "到 {time} 为止的这一小时线上自取已满。新的线上订单会被婉拒。",
  "Online pickup is full for the hour ending {time}. 1 online guest has been turned away this hour.":
    "到 {time} 为止的这一小时线上自取已满。本小时已婉拒 1 位线上顾客。",
  "Online pickup is full for the hour ending {time}. {count} online guests have been turned away this hour.":
    "到 {time} 为止的这一小时线上自取已满。本小时已婉拒 {count} 位线上顾客。",
  "Online pickup has room again. 1 online guest was turned away this hour.":
    "线上自取又有名额了。本小时曾婉拒 1 位线上顾客。",
  "Online pickup has room again. {count} online guests were turned away this hour.":
    "线上自取又有名额了。本小时曾婉拒 {count} 位线上顾客。",
  "Counter orders still go through. Cancel any unpaid counter order whose customer has left: it holds a place.":
    "柜台单照常可以下。顾客已离开、还没付款的柜台单请取消：它占着名额。",

  "Your sign-in on this screen has ended, so the bill isn't being read. Sign in again to keep working.":
    "这台设备上的登录已结束，所以账单没有在读取。请重新登录后继续工作。",
  "The bill wasn't read: your access doesn't allow it, or you have been signed out. Sign in again or ask a manager.":
    "账单没有读取：你的权限不能读取它，或者已经退出登录。请重新登录，或找店长。",
  "The bill could not be read again; showing the last update. Trying again by itself.":
    "账单暂时无法重新读取，显示的是上次的内容，正在自动重试。",
  "The network dropped, so this may not have gone through. Once you're connected, check whether the change is there before you do it again.":
    "网络断了，这次可能没有完成。连上网后，先看看改动是否已经保存，再决定要不要重做。",
  "You're offline, so the menu wasn't listed. List it again once you're connected.":
    "网络断了，菜单没有上架。连上网后再按「上架」。",
  "The network dropped, so we can't tell whether the menu was listed. Tap List it again once you're connected; it won't be listed twice.":
    "网络断了，不确定菜单有没有上架。连上网后再按一次「上架」，不会重复上架。",
  "The network dropped, so the new order wasn't saved. Your arrangement is still here; tap Save order again once you're connected.":
    "网络断了，新顺序没有保存。排好的顺序还在，连上网后再按「保存顺序」。",
  "The new order wasn't saved. Your arrangement is still here; tap Save order again.":
    "新顺序没有保存。排好的顺序还在，请再按「保存顺序」。",
  "Order placed": "下单时间",
  "You were signed out here because this account signed in on too many screens. The screen used longest ago signs out first. Sign in again to keep working.":
    "这个账号在太多块屏幕上登录了，最早使用的这块屏幕已被退出。请重新登录继续工作。",
  "One account works on a limited number of screens. Signing in here may sign out the screen used longest ago.":
    "一个账号能同时登录的屏幕有限，在这里登录可能会让最早使用的屏幕退出。",
  "Prices updated: {changes}. Subtotal now {subtotal}.":
    "价格已更新：{changes}。小计现为 {subtotal}。",
  "{dish} {old} → {new}": "{dish} {old} → {new}",
  "No longer offered: {changes}. Tap Change to choose again, or Remove.":
    "已不再供应：{changes}。请点“更改”重新选择，或点“移除”。",
  "{dish} ({options})": "{dish}（{options}）",
  "Price here ($)": "本店价格（$）",
  "Type the extra for each ticked choice (0.00 if it is free).":
    "为每个勾选的选项填写加价（免费请填 0.00）。",
  "a dish": "一道菜",
  "What goes live": "上架内容",
  "The menu as it is on this page: dishes, sections, photos and descriptions.":
    "本页上的菜单：菜品、分区、图片和描述。",
  "No price changes.": "价格没有变动。",
  "Names and allergens": "菜名和过敏原",
  "Renamed: {from} → {to}": "改名：{from} → {to}",
  "{dish}: {language} name added: {to}": "{dish}：新增{language}名称：{to}",
  "{dish}: {language} name taken off ({from})": "{dish}：去掉了{language}名称（{from}）",
  "{dish}: {language} name {from} → {to}": "{dish}：{language}名称 {from} → {to}",
  "{dish}: allergens changed · {allergens}": "{dish}：过敏原有改动 · {allergens}",
  "Name changes could not be checked just now. The names go live as they are on this page.":
    "暂时无法核对菜名改动。上架后菜名按本页显示的生效。",
  "No name or allergen changes.": "菜名和过敏原没有变动。",
  "another language": "其他语言",
  "{dish}: {to} (new)": "{dish}：{to}（新）",
  "{dish}: {from} → {to}": "{dish}：{from} → {to}",
  "(every Store)": "（所有门店）",
  "Someone else changed these prices. Listing them is your review: check each one.":
    "这些价格是其他人改的。上架即表示由你审核：请逐一检查。",
  "Not included": "不包括",
  "1 price change started on the Prices page stays there; it does not go live with the menu.":
    "在“价格”页开始的 1 项价格变动仍留在那里，不会随菜单上架。",
  "{count} price changes started on the Prices page stay there; they do not go live with the menu.":
    "在“价格”页开始的 {count} 项价格变动仍留在那里，不会随菜单上架。",
  "See them": "查看",
  "Another price change went live after these menu prices were changed. Listing them as they are would undo it.":
    "这些菜单价格修改之后，另一项价格变动已经生效。按现在的样子上架会撤销那项变动。",
  "Apply my price changes to the prices in use": "把我的价格修改应用到当前使用的价格上",
  "Answer allergens for {count} first: {dishes}.": "请先为 {count} 填写过敏原：{dishes}。",
  "1 dish": "1 道菜",
  "{count} dishes": "{count} 道菜",
  "Answer allergens": "填写过敏原",
  "A group named “{name}” already exists. It is ticked below.":
    "名为“{name}”的选项组已存在，已在下方勾选。",
  "Your price changes now start from the prices in use. Check them, then list.":
    "你的价格修改现在以当前使用的价格为基础。请检查后再上架。",
  "Someone changed this price since you opened the dish. Close it, open it again and check the price.":
    "你打开这道菜之后，有人改了这个价格。请关闭后重新打开，并检查价格。",
  "Only the owner changes this dish's price at every Store. Choose “Only at this Store”, or ask the owner.":
    "只有店主可以修改这道菜在所有门店的价格。请选择“仅限本门店”，或请店主修改。",
  "This dish has no price yet. Its first price is for every Store; the owner lists it.":
    "这道菜还没有价格。它的第一个价格适用于所有门店，由店主上架。",
  "Prices changed since you looked. Nothing was listed. Check them again, then list.":
    "你查看之后价格有变动。没有上架任何内容。请重新检查后再上架。",
  "Another price change went live after these menu prices were changed. Nothing was listed. Apply your price changes to the prices in use, check them, then list.":
    "这些菜单价格修改之后，另一项价格变动已经生效。没有上架任何内容。请把你的价格修改应用到当前使用的价格上，检查后再上架。",
  "A choice group by that name already exists. It is ticked below.":
    "同名的选项组已存在，已在下方勾选。",
  "Dish prices changed on the Menu page are already waiting there. List them on the Menu page first.":
    "在“菜单”页修改的菜品价格正在那里等待上架。请先在“菜单”页上架。",
  "Another price change went live after this one was started. Apply your changes to the prices in use, check them, then publish.":
    "这项价格变动开始之后，另一项价格变动已经生效。请把你的修改应用到当前使用的价格上，检查后再发布。",
  "To change one dish's price, open it on the Menu page. To change several prices together, start a price change here.":
    "要修改一道菜的价格，请在“菜单”页打开它。要一起修改多个价格，请在这里开始一项价格变动。",
  "The prices in use here": "本店当前使用的价格",
  "Your changes now start from the prices in use.": "你的修改现在以当前使用的价格为基础。",
  "Prices changed on the Menu page": "在“菜单”页修改的价格",
  "These are dish prices changed on the Menu page. They go live when someone presses List it there.":
    "这些是在“菜单”页修改的菜品价格。有人在那里点击“上架”后才会生效。",
  "Go to Menu": "前往菜单",
  "Prices changed since this was started": "开始之后价格已有变动",
  "Another price change went live after this draft was started. Publishing it as it is would undo that change, so it cannot be published until your changes start from the prices in use now.":
    "这份草稿开始之后，另一项价格变动已经生效。按现在的样子发布会撤销那项变动，所以要等你的修改以当前使用的价格为基础后才能发布。",
  "Apply my changes to the prices in use": "把我的修改应用到当前使用的价格上",
  "This Store charges its own price, {own}.": "本门店使用自己的价格：{own}。",
  "This Store charges the Brand price.": "本门店使用品牌价格。",
  "No price yet. The first price is for every Store.": "还没有价格。第一个价格适用于所有门店。",
  "Brand price: {brand}.": "品牌价格：{brand}。",
  "{price} for every Store once listed.": "上架后所有门店为 {price}。",
  "Change the price": "修改价格",
  "Only at this Store — changes now": "仅限本门店 — 立即生效",
  "At every Store — when you List it": "所有门店 — 上架时生效",
  "This changes the price at this Store only, now.": "这会立即修改本门店的价格，仅限本门店。",
  "This changes the price at every Store when you List it.": "这会在你上架时修改所有门店的价格。",
  "This Store keeps its own price {own}. To charge the new price here too, choose “Only at this Store”, or set it back to the Brand price on Prices.":
    "本门店仍使用自己的价格 {own}。要让本门店也使用新价格，请选择“仅限本门店”，或在“价格”页改回品牌价格。",
  "You can't change this dish's price. Ask the owner or the Store's manager.":
    "你不能修改这道菜的价格。请联系店主或本门店店长。",
  " · counts for {businessDate}": " · 计入{businessDate}",
  "Already paid on paper. Enter what the slip or cash record shows, then record it. Don't charge again.":
    "纸单已付款。按小票或现金记录填写后录入，请勿重复收款。",
  "Sent. This paper order was paid during the outage: don't charge again, record it below.":
    "已发送。此纸单已在停电/断网期间付款，请勿重复收款，在下方录入。",
  "Paper order {orderNumber}: record the payment taken during the outage":
    "{orderNumber} 号纸质单：录入停电/断网期间已收的款",
  "Record the paper order's payment": "录入纸单的付款",
  "Called and handed over · Order {orderNumber}": "已叫号并交给客人 · {orderNumber} 号单",
  "Hand over to customer · Order {orderNumber}": "交给顾客 · {orderNumber} 号单",
  "Someone else is collecting": "他人代取",
  "Check every item before you tap": "逐样核对后再点",
  "{lines} to hand over": "{lines} 待交",
  "Ready just now": "刚做好",
  "Ready {wait}": "已做好 {wait}",
  "Taken at the counter, so no pickup code was sent. Call the order number and check every item before you tap.":
    "柜台点单，没有发送取餐码。叫单号，点按前核对每件物品。",
  "Guest changed their mind": "客人改主意",
  "Guest left without paying": "客人未付款离开",
  "Not confirmed yet. Check the connection, then tap Cancel order again; it is never cancelled twice.":
    "尚未确认。请检查网络后再点“取消订单”，不会重复取消。",
  "This order was just paid. Cancel it from Orders instead (a refund is needed).":
    "此订单刚刚付款。请到订单页取消（需要退款）。",
  "A paper order was already paid during the outage. Record its payment instead.":
    "纸单已在停电/断网期间付款，请录入其付款。",
  "This order just changed. Close this and check it again.": "此订单刚有变化。请关闭后重新查看。",
  "Only a manager can cancel an order. Ask a manager.": "只有经理可以取消订单。请找经理。",
  "Not cancelled. Try again.": "未取消。请重试。",
  "Cancel order {orderNumber}?": "取消 {orderNumber} 号单？",
  "Nothing was charged. The order is kept as cancelled before payment, with your name and the reason, and its items go back to stock.":
    "尚未收款。订单会记录为付款前取消，并保留你的名字和原因，菜品退回库存。",
  "Back to edit": "返回修改",
  "Card declined? Try another card. Guest not paying? Cancel the order so its items go back to stock.":
    "卡被拒？换一张卡。客人不付了？取消订单，菜品退回库存。",
  "Card declined? Try another card. Guest not paying? Ask a manager to cancel it; otherwise it is released at {payBy}.":
    "卡被拒？换一张卡。客人不付了？请经理取消；否则在 {payBy} 自动释放。",
  "Take payment for each, on the card machine or in cash, and record it here before its time ends. A guest who isn't paying: cancel the order so its items go back to stock.":
    "逐单收款（刷卡机或现金），并在时间结束前在这里录入。客人不付款的，取消订单，菜品退回库存。",
  "Take payment for each, on the card machine or in cash, and record it here before its time ends. A guest who isn't paying: ask a manager to cancel it; otherwise it is released at its time and its items go back to stock.":
    "逐单收款（刷卡机或现金），并在时间结束前在这里录入。客人不付款的，请经理取消；否则到时自动释放，菜品退回库存。",
  "Cancelled before payment by staff · {reason}": "付款前由员工取消 · {reason}",
  "Name not added yet": "尚未填写姓名",
  "{name} · signed in with PIN": "{name} · 已用 PIN 登录",
  "{name} · signed in": "{name} · 已登录",
  "Signed in on this screen": "当前登录的人",
  "Payment taken": "收款",
  "Store owner": "店主",
  "Brand owner": "品牌负责人",
  "Store manager": "店长",
  "Area manager": "区域经理",
  "Round cancelled": "这一轮已取消",
  "Items cancelled": "已取消菜品",
  "Round {round} accepted": "第 {round} 轮接单",
  "Automatically, when paid · {at}": "付款后自动接单 · {at}",
  "Automatically, when sent (the table pays at the end) · {at}":
    "送出后自动接单（这桌最后结账）· {at}",
  "{name} · {at}": "{name} · {at}",
  "Paid online by the guest": "客人已在线付款",
  "Part {part} paid": "第 {part} 份已付",
  "Round {round} paid": "第 {round} 轮已付",
  "Paid online by the guest · {at}": "客人在线付款 · {at}",
  "{method} · {name} · {at}": "{method} · {name} · {at}",
  "Refund {amount}": "退款 {amount}",
  "{method} · asked by {name}, approved by {approver} · {at}":
    "{method} · {name}申请，{approver}批准 · {at}",
  "Written off {amount}": "核销 {amount}",
  "Asked by {name}, approved by {approver} · {at}": "{name}申请，{approver}批准 · {at}",
  "Returning to the staff list": "即将回到选人界面",
  "Returning to the staff list…": "正在回到选人界面…",
  "Returning to the staff list in {left} so the next person signs in as themselves. Tap anywhere to keep working.":
    "{left} 后回到选人界面，下一位用自己的 PIN 登录。点任意处继续使用。",
  "Too many wrong PINs on this tablet. Wait 1 minute, or an owner or manager can sign in with their PIN to clear it.":
    "这台平板输错次数过多。请等 1 分钟，或请店主或店长用自己的 PIN 登录来解除。",
  "Too many wrong PINs on this tablet. Wait {minutes} minutes, or an owner or manager can sign in with their PIN to clear it.":
    "这台平板输错次数过多。请等 {minutes} 分钟，或请店主或店长用自己的 PIN 登录来解除。",
  "Locked until {until}": "已锁定至 {until}",
  "Points are off for this store.": "本店未开启积分。",
  "Ask the owner to turn on points.": "请店主开启积分。",
  "Turn on in Store features": "在门店功能中开启",
  "Cancel the round": "取消这一轮",
  "Cancel {length} rounds": "取消 {length} 轮",
  Refused: "拒收",
  "Not approved": "未批准",
  "1 earlier change is kept in the record.": "更早的 1 项更改保留在记录中。",
  "{earlierChanges} earlier changes are kept in the record.":
    "更早的 {earlierChanges} 项更改保留在记录中。",
  "1 setting is not set yet. An unfinished draft can be saved.":
    "1 项设置尚未设置。未完成的草稿也可以保存。",
  "{length} settings are not set yet. An unfinished draft can be saved.":
    "{length} 项设置尚未设置。未完成的草稿也可以保存。",
  "Use a whole number.": "请填写整数。",
  "Must be at least {limit}.": "不能少于 {limit}。",
  "Must be at most {limit}.": "不能超过 {limit}。",
  "Must be fewer days than the expiry ({limit}).": "必须少于过期天数（{limit}）。",
  "Some numbers can't be used. Each one says why below it.": "有些数字不能使用，原因写在各自下方。",
  "Guests earn no points with these numbers.": "按这些数字，客人不会获得积分。",
  "About {percent}% back: a guest earns {earn} points per $1 and {redeem} points take $1 off.":
    "约返 {percent}%：每消费 $1 得 {earn} 分，{redeem} 分抵 $1。",
  "That gives back more than most stores (2–5%).": "这比大多数门店（2–5%）返得多。",
  "About {percent}% back: a guest earns 1 point per $1 and {redeem} points take $1 off.":
    "约返 {percent}%：每消费 $1 得 1 分，{redeem} 分抵 $1。",
  "Change not accepted. Only opening hours and dated closures can change here, and a change must be approved by someone other than its author.":
    "改动未被接受。这里只能改营业时间和指定日期的停业，而且改动必须由作者以外的人批准。",
  // WP-2423 D3: stock reasons and units.
  Spoiled: "变质",
  "Dropped or spilled": "掉落或洒出",
  "Preparation mistake": "制作失误",
  "Not good enough to serve": "品质不合格",
  "Returned by the guest": "客人退回",
  "Reviewed, OK": "已审核，无误",
  "Not actually wasted": "实际没有报损",
  "Damaged on delivery": "送货时损坏",
  "Expiry date too close": "临近保质期",
  "Wrong temperature": "温度不对",
  "More than ordered": "多送了",
  "Returned to supplier": "已退回供应商",
  "Entered in error": "录入错误",
  "Duplicate entry": "重复录入",
  Kilogram: "公斤",
  Gram: "克",
  Litre: "升",
  Millilitre: "毫升",
  Each: "个",
  Pack: "包",
  "The last count was wrong": "上次盘点有误",
  "Waste not recorded": "报损未记录",
  "Delivery not recorded": "收货未记录",
  "Used more or less than the recipe": "用量与配方不符",
  "Damaged or spoiled": "损坏或变质",
  "Missing or stolen": "丢失或被盗",
  "Kept in another place": "放在别处",
  "Reason not known": "原因不明",
  // WP-2423 sold-out-and-allergen-safety
  "Stock couldn't be checked just now, so items short of stock aren't marked. Refresh to try again.":
    "现在查不到库存，缺料售罄的菜没有标出来。请刷新再试。",
  "Extras and choices": "加料和选项",
  "Find a choice": "查找选项",
  "No choice matches.": "没有符合的选项。",
  "In: {list}": "用在：{list}",
  "{choice} · {group}": "{choice} · {group}",
  "{item} is sold out for today in every dish.": "{item}今天在所有菜里都已售罄。",
  "{item} is sold out in every dish until you bring it back.":
    "{item}在所有菜里都已售罄，恢复前一直售罄。",
  "{item} is back on.": "{item}已恢复供应。",
  "Back on": "恢复供应",
  "Open {item}": "打开{item}",
  "Allergy question": "过敏问题",
  "Table allergy: {list}": "本桌过敏：{list}",
  "Contains a table allergy": "含本桌过敏原",
  "Allergies at this table": "这桌的过敏",
  "Kitchen tickets for this table will show: {list}.": "这桌的厨房单会显示：{list}。",
  "No allergies marked for this table.": "这桌没有标过敏。",
  "Save allergies": "保存过敏",
  "This table is no longer open.": "这桌已经不在用餐中了。",
  "Allergies couldn't be saved. Try again.": "过敏没有保存上，请再试一次。",
  "Someone else changed this table's allergies, so yours weren't saved. Check the ticks and save again.":
    "别的同事刚改过这桌的过敏，您的修改没有保存。请核对勾选后再保存一次。",
  "Ticks only: ask the guest, and never write their name or health details.":
    "只打勾：问清客人，不要写名字或健康情况。",
  "Table {table}: no allergies marked.": "{table} 号桌：没有标过敏。",
  "Table {table}: kitchen tickets will show {list}.": "{table} 号桌：厨房单会显示{list}。",
  "Allergens declared by staff (not a stock item)": "员工申报的过敏原（不是库存品）",
  "Allergens declared by staff on the Menu page: not answered":
    "员工在菜单页申报的过敏原：尚未回答",
  "Adds no allergens (declared by staff on the Menu page; not a stock item)":
    "不增加过敏原（员工在菜单页申报；不是库存品）",
  "Adds {allergens} (declared by staff on the Menu page; not a stock item)":
    "增加{allergens}（员工在菜单页申报；不是库存品）",
  "may contain {allergen}": "可能含{allergen}",
  "Dishes that use what was thrown away: {dishes}. If none is left, guests already see them sold out. If some is left but you won't use it, mark them sold out.":
    "用到报废品的菜：{dishes}。如果一点不剩，顾客那边已经显示售罄；如果还剩一些但不打算用，请把这些菜标为售罄。",
  "Sold out now": "现在已售罄",
  "Off the menu now": "现在已下架",
  "A choice is sold out now": "所选的一项现在已售罄",
  "Has a choice sold out now": "含现在已售罄的选项",
  "Has a dish off the menu now": "含现在已下架的菜",
  "Has a dish sold out now": "含现在已售罄的菜",
  "Has dishes sold out or off the menu now": "含现在已售罄或已下架的菜",
  "This guest ordered before {dish} sold out. Offer a swap, or cancel that dish with a refund (reason: sold out).":
    "这位客人在{dish}售罄前已下单。可以请客人换一道，或取消这道菜并退款（原因：售罄）。",
  "Check ID (19+)": "查证件（19 岁以上）",
  Woks: "炒锅",
  "Fryer oil": "炸油",
  Grill: "烤架",
  Utensils: "厨具",
  "Prep surfaces": "备菜台面",
  Steamers: "蒸笼",
  "Kitchen allergens": "厨房过敏原",
  "Tick what your kitchen uses and shares. Guests read it above every dish's allergens.":
    "勾选厨房使用和共用的东西。顾客会在每道菜的过敏原上方看到。",
  "Not set yet.": "还没有设置。",
  "Our kitchen uses:": "本店厨房使用：",
  "Shared in our kitchen:": "厨房共用：",
  "Saved. Guests see it on the menu.": "已保存，顾客在菜单上能看到。",
  "Save kitchen allergens": "保存厨房过敏原",
  "Guests read: {statement}": "顾客会看到：{statement}",
  "The kitchen's allergen statement could not be read.": "读不到厨房过敏原说明。",
  "Allergens {choice} adds": "{choice}加的过敏原",
  "Adds allergens? Not answered": "加过敏原吗？未回答",
  "Adds no allergens": "不加过敏原",
  "Adds: {allergens}": "加：{allergens}",
  "Adds none": "都不加",
  // WP-2423 shared-table-checkout (c): the table's unsent cart; staff remove a dish with a reason.
  "In the cart (not ordered yet)": "购物车（还没下单）",
  "The table's cart could not be read. It is read again with the table.":
    "读不到这桌的购物车。会随这桌一起再读取。",
  "A guest is paying for these dishes now.": "客人正在为这些菜付款。",
  "The cart changed. Here it is as it stands now.": "购物车有变化，这是现在的样子。",
  "A dish no longer on the menu": "已不在菜单上的菜",
  "with options": "有选项",
  "Why remove {dish}?": "为什么删除{dish}？",
  "Guest left": "客人已离开",
  "Can't make it": "做不了",
  "Remove from cart": "从购物车删除",
  "From the guests' phones (not sent yet)": "客人手机上还没送出的菜",
  "From the guests' phones (sent with this round)": "客人手机上的菜（随这一轮送出）",
  "This round includes dishes from the guests' phones: {dishes}.":
    "这一轮包含客人手机上的菜：{dishes}。",
  "A guest is sending these dishes from their phone now.": "客人正在用手机送出这些菜。",
  "A guest is sending these dishes from their phone now. Send when they finish, or ask them.":
    "客人正在用手机送出这些菜。等客人送完再发送，或问一下客人。",
  "From the guests' phones": "客人手机上的",
  "Your items": "你点的",
  "Estimated subtotal": "预计小计",
  "Send with this round": "一起送",
  "Take out": "删掉",
  "Phone {number} has left": "手机 {number} 已离开",
  "Removed from the guests' cart: {names}.": "已从客人的购物车删掉：{names}。",
  "Guests changed their cart just now. Check the list again, then send. Nothing was sent or charged.":
    "客人刚改了购物车。请再看一下清单后发送。没有下单，也没有收款。",
  "The guests' cart couldn't be read just now. Sending still checks it, and nothing is sent twice.":
    "暂时读不到客人的购物车。发送时仍会核对，不会重复下单。",
  "A guest is paying for these dishes on their phone now. Send when they finish, or ask them.":
    "有客人正在手机上为这些菜付款。等他们付完再发送，或问一下客人。",
  "Sold out or off the menu now. It is taken out.": "现在不供应，已删掉。",
  "Take {name} out of this round": "把{name}从这一轮删掉",
  "Send {name} with this round": "把{name}一起送",
  "Taken out": "已删掉",
  "Offline. Nothing was confirmed; Try again sends the same request again.":
    "网络断开，没有确认成功；按“重试”会发送同一个请求。",
  "Your roles changed meanwhile. Check the list again, then choose.":
    "角色刚被别人改过，请重新看一下列表再选。",
  "You cannot approve these on your own now: someone else also approves roles, or Sole operator is off.":
    "现在不能自己批准：还有别人能批准角色，或者独立经营没有开启。",
  "Your access doesn't allow changing roles. Ask the owner.": "你的权限不能修改角色，请找店主。",
  "Adds these roles:": "会添加这些角色：",
  "Every role in this set is already here.": "这一组的角色店里都已经有了。",
  "{name} is already here.": "{name}已经有了。",
  "{name} was removed here, so it isn't added again. Bring it back on Roles.":
    "{name}之前被移除了，所以不会再加；需要的话在“角色”里恢复使用。",
  "You already have a role called {name}, so it isn't added.":
    "店里已有叫{name}的角色，所以不再添加。",
  "Keeps: {list}.": "保留：{list}。",
  "Also remove the roles this kind of shop doesn't use: {list}. Nobody holds them, and you can bring any back.":
    "同时移除这类店用不到的角色：{list}。没有人持有，以后随时可以恢复使用。",
  "{name} stays: {count} staff hold it.": "{name}保留：有 {count} 位员工持有。",
  "{name} stays: a change or staff request for it is waiting.":
    "{name}保留：它有一项等待中的改动或员工角色申请。",
  "Roles for your kind of shop": "按店型设置角色",
  "Offline. The roles for your kind of shop show again when you're back online.":
    "网络断开。恢复联网后会再显示按店型的角色。",
  "The roles for your kind of shop didn't load. Nothing was changed.":
    "按店型的角色没有读到，什么都没改。",
  "Done. The roles this kind of shop doesn't use were removed.": "好了，这类店用不到的角色已移除。",
  "Added {count} roles. Each is on once it is approved.": "已添加 {count} 个角色，批准后启用。",
  "Your new roles are on. Give them to staff on Staff.": "新角色已启用，可以在“员工”里分给员工。",
  "Your new role is on. Give it to staff on Staff.": "新角色已启用，可以在“员工”里分给员工。",
  "Staff can be given it once it is approved and turned on.": "批准并启用后才能分给员工。",
  "New role: {name}.": "新角色：{name}。",
  "this new role": "这个新角色",
  "Approve it on my own and turn it on": "我自己批准并启用",
  "You sent this role": "这个角色是你送审的",
  "Someone else who approves roles must approve it.": "需要另一位能批准角色的人来批准。",
  "Turn it on": "启用",
  "{yourPart} and you are the only person who holds {permissionName} (sole operator), so you may approve them yourself. Check them first:":
    "{yourPart}，而你是唯一持有{permissionName}的人（独立经营者），因此可以自行批准。请先核对：",
  "Not done yet: nobody can be given these roles until they are on.":
    "还没完成：这些角色启用之前，不能分给任何员工。",
  "Waiting for another person who approves roles: {list}.":
    "等待另一位能批准角色的人批准：{list}。",
  "{list} weren't approved, or were withdrawn. Choose your kind of shop again to send them for approval again.":
    "{list}没有获批，或已撤回。重新选择店型，即可再次送审。",
  "{list} wasn't approved, or was withdrawn. Choose your kind of shop again to send it for approval again.":
    "{list}没有获批，或已撤回。重新选择店型，即可再次送审。",
  "{list} were removed, so no role for your kind of shop is in use. Bring them back on Roles, or start from the roles of another kind of shop.":
    "{list}都已移除，所以现在没有在用的店型角色。可以到“角色”里恢复使用，或按另一种店型添加角色。",
  "{list} was removed, so no role for your kind of shop is in use. Bring it back on Roles, or start from the roles of another kind of shop.":
    "{list}已移除，所以现在没有在用的店型角色。可以到“角色”里恢复使用，或按另一种店型添加角色。",
  "See them on Roles": "到“角色”里查看",
  "See it on Roles": "到“角色”里查看",
  "Not done yet: nobody can be given this role until it is on.":
    "还没完成：这个角色启用之前，不能分给任何员工。",
  "Waiting for approval: {list}.": "等待批准：{list}。",
  "Staff can be given them once they are approved and turned on.": "批准并启用后才能分给员工。",
  "New roles: {list}.": "新角色：{list}。",
  "these new roles": "这些新角色",
  "Approve them on my own and turn them on": "我自己批准并启用",
  "You sent these roles": "这些角色是你送审的",
  "Someone else who approves roles must approve them.": "需要另一位能批准角色的人来批准。",
  "Approved, not on yet: {list}.": "已批准、还没启用：{list}。",
  "Turn them on": "启用",
  "Choose what kind of shop this is. You start with the roles that kind of shop usually has, and you can change, add or remove any of them afterwards.":
    "选一下这是什么类型的店。会先给你这类店通常有的角色，之后可以随时修改、添加或移除。",
  "What kind of shop is this?": "这是什么类型的店？",
  "Use these roles": "用这些角色",
  "Who does what": "谁做什么",
  "Your roles are set up for your kind of shop.": "角色已按你的店型设置好。",
  "Change them on Roles": "到“角色”里修改",
  "Start from the roles of another kind of shop": "按另一种店型添加角色",
  "Bubble tea or tea shop": "奶茶店或茶饮店",
  "Dessert shop": "甜品店",
  "Hotpot restaurant": "火锅店",
  "Full-service Chinese restaurant": "中餐正餐（桌边服务）",
  "Counter service: guests order and pay first, no waiters": "柜台点单、先付款，没有服务员",
  "Drink maker": "饮品师",
  "Dessert maker": "甜品师",
  Floor: "楼面",
  Runner: "传菜",
  Cashier: "收银",
  "Takes orders and payment at the counter, hands over pickups, seats pay-first tables and marks items sold out":
    "柜台点单收款、交付自取、安排先付款的桌位、标记售罄",
  "Makes drinks from the order screen, remakes a wrong one, marks items sold out and hands orders over":
    "按订单屏做饮品、做错重做、标记售罄、交付订单",
  "Makes desserts from the order screen, remakes a wrong one, marks items sold out and hands orders over":
    "按订单屏做甜品、做错重做、标记售罄、交付订单",
  "Seats guests, takes table orders, accepts guests' rounds, serves dishes and answers table calls":
    "带位、桌边点单、接收客人下的单、上菜、处理呼叫",
  "Brings dishes from the kitchen to the tables and marks them served":
    "把菜从厨房送到桌上并标记已上",
  "Starts table checkout, takes card and cash, closes paid tables, takes takeout orders and hands them over, and records refund requests":
    "开始结账、收刷卡和现金、关闭已付清的桌、接外带单并交付、登记退款申请",
  "Added 1 role. It is on once it is approved.": "已添加 1 个角色，批准后启用。",
  "{name} wasn't approved, or was withdrawn, so nobody can be given it yet. These roles send it for approval again.":
    "{name}没有被批准或已撤回，现在还不能分给员工；用这些角色会把它重新送审。",
  "Record cash given back": "记录已退还现金",
  "Round {sequence} of order {orderNumber} was paid in cash at the table. Hand {amount} back to the guest from the drawer first (whole nickels, rounded to 5 cents), then record it here.":
    "{orderNumber} 号单第 {sequence} 轮是在桌边付的现金。请先从钱箱把 {amount} 退给客人（按 5 分取整），再在这里记录。",
  "Round {sequence} of order {orderNumber} was paid on the store's card machine at the table. Refund {amount} to the guest's card on the machine first, then record it here.":
    "{orderNumber} 号单第 {sequence} 轮是在桌边用门店刷卡机付款的。请先在刷卡机上向客人的卡退回 {amount}，再在此记录。",
  "Order {orderNumber} was paid in cash. Hand {amount} back to the guest from the drawer first (whole nickels, rounded to 5 cents), then record it here.":
    "{orderNumber} 号单是现金付款。请先从钱箱把 {amount} 退给客人（按 5 分取整），再在这里记录。",
  "Gave back {amount} in cash": "已退还现金 {amount}",
  "Cash given back recorded: {amount} at {time}.": "已记录退还现金：{time} 退还 {amount}。",
  "The guest paid in cash. Hand back {cash} from the drawer (the refund of {amount}, in whole nickels), then record it here.":
    "客人是现金付款。请从钱箱退还 {cash}（退款 {amount}，按 5 分取整），再在这里记录。",
  "Given back earlier, while the system was unreachable": "系统连不上时已经退还",
  " (cash)": "（现金）",
  "Paid in cash {paid} · change {change} · given back in full":
    "现金付款 {paid} · 找零 {change} · 已全部退还",
  "Paid in cash {paid} · change {change} · {refunded} given back":
    "现金付款 {paid} · 找零 {change} · 已退还 {refunded}",
  "Paid in cash {paid} · change {change}": "现金付款 {paid} · 找零 {change}",
  "Paid in cash {paid} · given back in full": "现金付款 {paid} · 已全部退还",
  "Paid in cash {paid} · {refunded} given back": "现金付款 {paid} · 已退还 {refunded}",
  "Paid in cash {paid}": "现金付款 {paid}",
  "Cash given back in full, including any tip.": "现金已全部退还，含小费。",
  "Give back {value} in cash, then record it here.": "请退还现金 {value}，再在这里记录。",
  "It was paid in cash: give back {value} in cash, then record it here.":
    "这单是现金付款：请退还现金 {value}，再在这里记录。",
  "The cash was given back.": "现金已退还。",
  "Paid in cash. To give it all back before the kitchen starts, cancel the order. To give back some items, a manager opens Payments and refunds and records the refund; the cash goes back in whole nickels (rounded to 5 cents).":
    "现金付款。厨房开始做之前要全部退还，请取消订单。只退部分菜品，由店长在“付款与退款”里记录退款；现金按 5 分取整退还。",
  "Cash to give back": "需要退还的现金",
  "Take {amount} in cash": "收现金 {amount}",
  "How the guest pays": "客人怎么付",
  "Count the cash before you record it. Once recorded, it goes back only by cancelling the order or by a refund a manager records.":
    "先点清现金再记录。记录后只能通过取消订单，或由店长记录退款来退还。",
  "Check the cash received and the paid-at time.": "请检查收到的现金和付款时间。",
  "No answer from the system. Record again: it sends the same {amount} received, so it is never counted twice.":
    "系统没有回应。请再次记录：会发送同样的收款 {amount}，不会重复计入。",
  "That is {change} in change. Check the cash received before you record it.":
    "找零 {change}。记录前请核对收到的现金。",
  "I counted {amount} received": "我已点清收到的 {amount}",
  "Paid in cash.": "已现金付款。",
  "Cash recorded. Give {change} change. It is not in the kitchen yet: accept it in Orders now (or ask a manager to); an order that isn't accepted in time expires and the cash must be given back.":
    "现金已记录。请找零 {change}。还没送到厨房：请现在在“订单”里接单（或请店长接单）；没有及时接单的订单会过期，现金要退还给客人。",
  "Cash recorded after the outage and accepted. If it was already made and handed over, mark it ready in Kitchen and handed over in Pickup.":
    "断网期间收的现金已补录并接单。如果已经做好并交给客人，请在“厨房”标为已做好，在“取餐”标为已交付。",
  "Cash recorded. Give {change} change. Sent to the kitchen.":
    "现金已记录。请找零 {change}。已送到厨房。",
  " · cash given back": " · 现金已退还",
  " · give back cash": " · 需退还现金",
  "Expired · give back cash": "已过期 · 需退还现金",
  "{store} · Pickup · paid at the counter, card machine or cash":
    "{store} · 自取 · 在柜台付款，刷卡机或现金",
  "Sent. Take {amount} in cash with tax and tip (rounded to 5 cents).":
    "已送出。请收现金 {amount}，含税和小费（按 5 分取整）。",
  "Cash total (rounded to 5 cents)": "现金合计（按 5 分取整）",
  "Sent and paid in cash: {amount} with tax and tip.": "已送出并现金付款：{amount}，含税和小费。",
  "Take {amount} in cash (rounded to 5 cents), count it, then record it here. The kitchen starts this order once it is recorded.":
    "收现金 {amount}（按 5 分取整），点清后在这里记录。记录后厨房才开始做这单。",
  "Awaiting payment at the counter": "等待柜台收款",
  "Paid in cash": "现金付款",
  "These paper orders were paid during the outage, but their payment isn't recorded yet. Record each from its paper slip before its time ends; don't charge again.":
    "这些纸质订单在停电/断网时已经付款，但付款还没录入。请在时间结束前按纸质单逐一录入，不要再收一次。",
  "Paid during the outage, but its payment isn't recorded yet: record it below from the paper slip. Don't charge again. If it isn't recorded by {at}, it can only be entered again from the paper slip.":
    "停电/断网时已付款，但付款还没录入：请在下方按纸质单录入，不要再收一次。如果 {at} 前没有录入，只能按纸质单重新录入。",
  "Not paid yet: take payment on the card machine or in cash, then record it below (or from Counter order). A guest who isn't paying: cancel it below so its items go back to stock.":
    "尚未付款：请用刷卡机或现金收款，然后在下方（或在柜台点单）录入。客人不付款：在下方取消这单，菜品退回库存。",
  "Not paid yet: take payment on the card machine or in cash, then record it below (or from Counter order). A guest who isn't paying: ask a manager to cancel it; otherwise it is released at {at} and its items go back to stock.":
    "尚未付款：请用刷卡机或现金收款，然后在下方（或在柜台点单）录入。客人不付款：请经理取消；否则 {at} 自动释放，菜品退回库存。",
  "Paid on the card machine during the outage.": "停电/断网时已用刷卡机付款。",
  "How it was paid during the outage": "停电/断网时的付款方式",
  "Sending records the order and the payment on the slip together. Don't charge the guest again. The slip's approval code, never the card number.":
    "发送时会同时录入订单和签购单上的付款，不要再向客人收款。填签购单上的授权码，切勿填写卡号。",
  "Sending records the order and the cash taken during the outage together. Don't take the cash again.":
    "发送时会同时录入订单和停电/断网时收的现金，不要再收一次现金。",
  "Send and record paper order": "发送并录入纸质订单",
  "Paper order {orderNumber}: its payment isn't recorded yet":
    "{orderNumber} 号纸质单：付款还没录入",
  "Paid in cash during the outage": "停电/断网时现金付款",
  "Paid on the card machine during the outage": "停电/断网时刷卡付款",
  "Record paper payment · {amount}": "录入纸单付款 · {amount}",
  "Don't charge the guest again. If the paper slip took another amount, enter it above with why: the order stays as it is and the difference is recorded.":
    "不要再向客人收款。纸单收的金额不一样时，在上面填写金额和原因：订单不变，差额会单独记下。",
  "Card declined? Try another card.": "刷卡被拒？请换一张卡。",
  "The total changed. Check it against the paper slip, then record the payment.":
    "总额有变化。请和纸质单核对后再录入付款。",
  "The total is now {totalMinor}. Check it against the paper slip, then record it.":
    "总额现在是 {totalMinor}。请和纸质单核对后再录入。",
  "The time to record this paper order's payment has ended, so it can't be recorded on it. Enter it again from the paper slip as a new paper order; a manager then links the new one to it. Don't charge the guest again.":
    "这张纸质订单的付款录入时间已过，不能再在这单上录入。请按纸质单重新录入为新的纸质订单，再由经理把新订单关联到这单。不要再向客人收款。",
  "The order is in, but its payment from the paper slip isn't recorded yet. Record it again below: the same payment is never counted twice.":
    "订单已录入，但纸质单上的付款还没录入。请在下方再录一次：同一笔付款不会重复计算。",
  "Its payment wasn't recorded by {at}. The order stays in the system, but its payment can't be recorded on it now: enter it again from the paper slip as a new paper order, then a manager links the new one to it. Don't charge the guest again.":
    "{at} 前没有录入付款。这单仍保留在系统里，但已不能在这单上录入付款：请按纸质单重新录入为新的纸质订单，再由经理把新订单关联到这单。不要再向客人收款。",
  "{minutes} min left: record this paper order's payment by {at}. Until it is recorded the sale isn't in the day's takings; after {at} it can only be entered again from the paper slip.":
    "还剩 {minutes} 分钟：请在 {at} 前录入这张纸质订单的付款。录入前这笔销售不计入当天营业额；{at} 后只能按纸质单重新录入。",
  "Record this paper order's payment now. Until it is recorded the sale isn't in the day's takings; if it still isn't by {at}, it can only be entered again from the paper slip.":
    "请现在录入这张纸质订单的付款。录入前这笔销售不计入当天营业额；如果 {at} 前仍未录入，只能按纸质单重新录入。",
  "Not recorded by {at} · enter it again from the paper slip": "{at} 前未录入 · 请按纸质单重新录入",
  "Paid during the outage · record it by {at}": "停电/断网时已付款 · 请在 {at} 前录入",
  "Paid on paper · payment not recorded": "纸单已付款 · 付款还没录入",
  "Paid on paper · entered again": "纸单已付款 · 已重新录入",
  "Paid on paper · its sale is on order {orderNumber}":
    "纸单已付款 · 这笔销售记在 {orderNumber} 号单上",
  "Closed · entered again as order {orderNumber}": "已关闭 · 已重新录入为 {orderNumber} 号单",
  "Paid on paper during the outage. Its sale is on order {orderNumber}; don't charge again.":
    "断网期间已按纸单付款。这笔销售记在 {orderNumber} 号单上，不要再收款。",
  "Payment not recorded": "付款未录入",
  "Record paper payment": "录入纸单付款",
  "Order {number} is already paid; its payment is recorded. Don't charge the guest again; Orders shows it.":
    "{number} 号单已经付款，付款已录入。不要再向客人收款；可在订单页查看。",
  "This round for {table} was sent before, on order {number}. Its time to pay has ended, so it was taken off and nothing was charged. Nothing new was sent. Open it in Orders.":
    "{table}的这一轮之前已经发送，在 {number} 号单里。付款时限已过，这一轮已撤下，没有收款。这次没有发送新的菜品。请在“订单”中查看。",
  "The last paper order sent from this tablet ({time}) got no answer, so it may already be recorded. Enter the same slip and send: the order already recorded comes back, never a second sale. Or look for it in Orders first.":
    "这台平板上次发送的纸质订单（{time}）没有收到答复，可能已经录入。按同一张纸质单填写后发送：会找回已录入的订单，不会多记一笔。也可以先到订单页查找。",
  "The last order sent from this tablet ({time}) got no answer, so it may already be placed. Enter it again and send: the order already placed comes back, never a second one. Or look for it in Orders first.":
    "这台平板上次发送的订单（{time}）没有收到答复，可能已经下单。重新填写后发送：会找回已下的订单，不会再下一张。也可以先到订单页查找。",
  "Sent this slip from another tablet and got no answer? Look for it in Orders (Recorded after outage, by time and amount) before entering it here.":
    "在另一台平板上发送过这张纸质单但没收到答复？先到订单页按时间和金额查找（停电/断网后补录），再在这里录入。",
  "This paper order's payment is no longer waiting to be recorded (already recorded, or it was entered again). The list will update.":
    "这张纸质订单的付款已不需要录入（已经录入，或已重新录入）。列表会自动更新。",
  "Paid in cash during the outage: {amount}. Its change was given then.":
    "停电/断网时已收现金：{amount}。找零当时已经给过。",
  "Check the paid-at time on the paper slip, then record it again.":
    "请核对纸质单上的付款时间，然后再录入一次。",
  "This paper order's payment is already recorded and in the day's takings. Don't record it or charge the guest again; Orders shows it.":
    "这张纸质订单的付款已经录入，已计入当天营业额。不要再录入，也不要再向客人收款；可在订单页查看。",
  "Cash recorded after the outage. It is not in the kitchen yet: accept it in Orders now (or ask a manager to); an order that isn't accepted in time expires and the cash must be given back.":
    "停电/断网后的现金已录入。它还没进厨房：请现在在订单页接单（或请经理接单）；没有按时接单的订单会过期，现金需退还客人。",
  "Paper orders were paid during the outage: record each from its paper slip, don't charge again. Take payment for the others on the card machine or in cash; a guest who isn't paying: cancel it so its items go back to stock.":
    "纸质订单在停电/断网时已经付款：请按纸质单逐一录入，不要再收一次。其他订单用刷卡机或现金收款；客人不付款：取消该单，菜品退回库存。",
  "Paper orders were paid during the outage: record each from its paper slip, don't charge again. Take payment for the others on the card machine or in cash; a guest who isn't paying: ask a manager to cancel it.":
    "纸质订单在停电/断网时已经付款：请按纸质单逐一录入，不要再收一次。其他订单用刷卡机或现金收款；客人不付款：请经理取消。",
  "That paid-at time is before this store started recording sales in the system. Nothing was sent. Check the time on the paper slip, then send again.":
    "这个付款时间早于本店开始在系统里记录销售的时间。订单没有发送。请核对纸质单上的时间后再发送。",
  "That paid-at time is later than now, or more than 3 days ago, by the system's clock. Nothing was sent. Check the time on the paper slip and this device's clock, then send again.":
    "按系统时间，这个付款时间晚于现在，或早于 3 天前。订单没有发送。请核对纸质单上的时间和这台设备的时钟后再发送。",
  "Orders with a dish sold out since it was ordered": "有菜在下单后售罄的订单",
  "Orders with a dish sold out or taken off the menu since it was ordered":
    "有菜在下单后售罄或下架的订单",
  "{orders} not paid yet. Open each on Orders: tell the guest before they pay, or offer a swap.":
    "{orders}尚未付款。在订单页逐一打开：在客人付款前告诉客人，或请客人换一道。",
  "{orders} waiting to be accepted and {unpaid} not paid yet. Open each on Orders: offer the guest a swap, or cancel that dish (with a refund if it was paid).":
    "{orders}等待接单，{unpaid}尚未付款。在订单页逐一打开：请客人换一道，或取消这道菜（已付款的会退款）。",
  "{orders} waiting to be accepted. Open each on Orders: offer the guest a swap, or cancel that dish with a refund.":
    "{orders}等待接单。在订单页逐一打开：请客人换一道，或取消这道菜并退款。",
  "{item} saved. Guests and the kitchen already see what its choices add; the rest shows when the menu is listed.":
    "{item}已保存。顾客和厨房已经能看到各选项新增的过敏原；其他改动在菜单上架后显示。",
  "Not answered yet whether these choices add allergens: {choices}. Guests are asked to check with staff until you answer “Adds allergens?” under each.":
    "这些选项还没回答是否会加过敏原：{choices}。在你逐一回答“加过敏原吗？”之前，顾客会被提醒先问店员。",
  "What you typed here is not saved yet. Switching the language reloads the page and loses it. Switch anyway?":
    "这里填写的内容还没保存。切换语言会重新加载页面，内容会丢失。仍要切换吗？",
  "Can't reach the system right now, so the language can't change. This screen stays as it is; try again once connected.":
    "现在连不上系统，语言暂时换不了。这一页保持不变，联网后再试。",
  "Table ordering": "堂食点单",
  "Delivery ordering": "外送点单",
  "Table and pickup ordering": "堂食和自取点单",
  "Table and delivery ordering": "堂食和外送点单",
  "Pickup and delivery ordering": "自取和外送点单",
  "{services} paused until {time} · {open} still open": "{services}已暂停，到 {time} · {open}照常",
  "{services} starts again at {time} (in {minutes} min). {open} is still open.":
    "{services}将于 {time} 恢复（还有 {minutes} 分钟）。{open}照常。",
  "Closing out {rounds} leaves {machine} to refund on the card machine.":
    "结束{rounds}后，还需在刷卡机上退款 {machine}。",
  "Closing out {rounds} {refunds}.": "结束{rounds}{refunds}。",
  "{what} The reason recorded is “Guests left”.": "{what}记录的原因为“顾客已离开”。",
  " · voided by {reviewedBy} ({reasonCode})": " · 已由{reviewedBy}作废（{reasonCode}）",
  " · reviewed by {reviewedBy} ({reasonCode})": " · 已由{reviewedBy}审核（{reasonCode}）",
  "Give back {refundMinor} in cash from the drawer, tip included, in whole nickels.":
    "从钱箱退还现金 {refundMinor}，含小费，按 5 分取整。",
  "{already} was already given back. Give back the remaining {refundMinor} in cash from the drawer, in whole nickels.":
    "已退还 {already}。请从钱箱退还剩下的现金 {refundMinor}，按 5 分取整。",
  "Quick cash amounts": "常用现金金额",
  "Approved — give it back in cash and record it": "已批准 — 请退还现金并记录",
  "Given back in cash": "已退还现金",
  "To give back in cash": "待退还现金",
  "{amount} to give back in cash once an owner approves it.": "店主批准后退还现金 {amount}。",
  "Paid in cash. Recording this request gives nothing back yet: once it is approved, a manager or the owner gives back {drawer} from the drawer (the refund of {requested}, in whole nickels) and records it on the payment page.":
    "现金付款。记录这个请求还不会退钱：批准后，由店长或店主从钱箱退还现金 {drawer}（退款 {requested}，按 5 分取整），并在付款页记录。",
  "Paid in cash. Recording this request gives nothing back yet: a manager or the owner gives back {drawer} from the drawer (the refund of {requested}, in whole nickels) and records it on the payment page.":
    "现金付款。记录这个请求还不会退钱：由店长或店主从钱箱退还现金 {drawer}（退款 {requested}，按 5 分取整），并在付款页记录。",
  "Paid in cash. After the request is recorded and approved, give back {drawer} from the drawer (the refund of {requested}, in whole nickels) and record it under the request.":
    "现金付款。请求记录并批准后，请从钱箱退还现金 {drawer}（退款 {requested}，按 5 分取整），再在请求下记录。",
  "Paid in cash. After the request is recorded, give back {drawer} from the drawer (the refund of {requested}, in whole nickels) and record it under the request.":
    "现金付款。请求记录后，请从钱箱退还现金 {drawer}（退款 {requested}，按 5 分取整），再在请求下记录。",
  "Request recorded for {total}. Nothing is given back yet. You run this business alone: open Approvals and approve it yourself after confirming it is you, then give back {drawer} from the drawer (in whole nickels) and record it here.":
    "已记录 {total} 的退款请求，还没有退钱。这家店只有你一人经营：确认是你本人后，打开“审批”自己批准，再从钱箱退还现金 {drawer}（按 5 分取整）并在这里记录。",
  "Request recorded for {total}. Nothing is given back yet: once the owner approves it, give back {drawer} from the drawer (in whole nickels) and record it here. Ask the owner to open Approvals on this device or theirs. If more than 15 minutes pass after your verification, you'll be asked to verify again here.":
    "已记录 {total} 的退款请求，还没有退钱：店主批准后，请从钱箱退还现金 {drawer}（按 5 分取整）并在这里记录。请店主在这台设备或自己的设备上打开“审批”。如果你验证后超过 15 分钟，这里会请你再验证一次。",
  "Request recorded for {total}. Nothing is given back yet: once the owner approves it, a manager or the owner gives back {drawer} from the drawer (in whole nickels) and records it on the payment page. Ask the owner to open Approvals on this device or theirs. If more than 15 minutes pass after your verification, you'll be asked to verify again here.":
    "已记录 {total} 的退款请求，还没有退钱：店主批准后，由店长或店主从钱箱退还现金 {drawer}（按 5 分取整），并在付款页记录。请店主在这台设备或自己的设备上打开“审批”。如果你验证后超过 15 分钟，这里会请你再验证一次。",
  "Request recorded for {total}. Now give back {drawer} from the drawer (in whole nickels) and record it under the request above.":
    "已记录 {total} 的退款请求。请从钱箱退还现金 {drawer}（按 5 分取整），再在上面的请求下记录。",
  "Request recorded for {total}. Nothing is given back yet: a manager or the owner gives back {drawer} from the drawer (in whole nickels) and records it on the payment page.":
    "已记录 {total} 的退款请求，还没有退钱：由店长或店主从钱箱退还现金 {drawer}（按 5 分取整），并在付款页记录。",
  "Paid in cash at the counter. Its refunds are given back in cash from the drawer, in whole nickels (rounded to 5 cents), and recorded here; they count on the day they are given back.":
    "在柜台用现金付款。退款从钱箱以现金退还（按 5 分取整），并在这里记录；按退还当天计入。",
  "Record {amount} given back in cash": "记录已退还现金 {amount}",
  "Asked by {name}, waiting for you to give it back in cash": "{name}提交，等你退还现金",
  "Asked by {name}, waiting for a manager or the owner to give it back in cash":
    "{name}提交，等店长或店主退还现金",
  "Recorded, not given back yet. The guest has not been refunded.":
    "已记录，还没有退还。顾客还没有拿到退款。",
  "Paid in cash: give back {cash} from the drawer (the refund of {amount}, in whole nickels), then record it on the payment page.":
    "现金付款：请从钱箱退还现金 {cash}（退款 {amount}，按 5 分取整），再在付款页记录。",
  "Paid in cash: a manager or the owner gives back {cash} from the drawer (the refund of {amount}, in whole nickels) and records it on the payment page.":
    "现金付款：由店长或店主从钱箱退还现金 {cash}（退款 {amount}，按 5 分取整），并在付款页记录。",
  "Cash at the counter": "柜台现金",
  "Approved — give back {cash} in cash, then record it": "已批准 — 请退还现金 {cash}，再记录",
  "Approve giving back {cash} in cash": "批准退还现金 {cash}",
  "Approved. Give back {cash} in cash from the drawer (the refund of {amountMinor}, in whole nickels), then record it on the payment page. It counts on the day it is given back.":
    "已批准。请从钱箱退还现金 {cash}（退款 {amountMinor}，按 5 分取整），再在付款页记录。按退还当天计入。",
  "Record the cash given back": "记录已退还的现金",
  "Cancelled. {amount} was given back in cash. The guest is told.":
    "已取消。已退还现金 {amount}。已通知顾客。",
  "Cancelled. Give back {amount} in cash from the drawer, in whole nickels, then record it on the order. The guest is told.":
    "已取消。请从钱箱退还现金 {amount}（按 5 分取整），再在订单上记录。已通知顾客。",
  "Linking…": "正在关联…",
  "No answer from the system. Try again: it is never closed twice.":
    "系统没有回应。请再试一次：不会重复关闭。",
  "Its payment can still be recorded on it. Record it here instead.":
    "这单的付款仍可录入，请直接在这单上录入。",
  "That order isn't a paper order sent after this one with its payment recorded. Choose another.":
    "所选订单不是在这单之后发送、已录入付款的纸质订单。请另选一单。",
  "That new order already stands for another paper order. Choose another.":
    "所选新订单已关联到另一张纸质订单。请另选一单。",
  "This order changed. The list will update.": "这单已有变化，列表会自动更新。",
  "Only a manager or the owner links it.": "只有经理或店主可以关联。",
  "Not linked. Try again.": "没有关联成功，请再试一次。",
  "Link the re-entered order": "关联重新录入的订单",
  "Paper order {orderNumber} was entered again": "{orderNumber} 号纸质单已重新录入",
  "Choose the new paper order this one was entered again as. This order then closes as entered again, and its sale counts once, as the new order.":
    "请选择这单重新录入成的新纸质订单。之后这单记为“已重新录入”并关闭，这笔销售只按新订单计算一次。",
  "No new paper order with its payment recorded yet. Enter this one again from its paper slip as a paper order first, then link it here.":
    "还没有已录入付款的新纸质订单。请先按纸质单把这单重新录入为纸质订单，再回到这里关联。",
  "New paper order": "新的纸质订单",
  "Order {orderNumber} · sent {sentAt} · dishes {sale} · paid {paid}":
    "{orderNumber} 号单 · {sentAt} 发送 · 菜品 {sale} · 已付 {paid}",
  "Paper order {orderNumber}: dishes {amount} with tax, before tip.":
    "{orderNumber} 号纸质单：菜品 {amount}（含税，不含小费）。",
  "Less than this paper order: it can't carry this sale.": "比这张纸质单少：不能记下这笔销售。",
  "That new order's dishes come to less than this paper order's, so it can't carry this sale. Enter the paper slip again in full, then link that order.":
    "所选新订单的菜品金额比这张纸质单少，不能记下这笔销售。请按纸质单完整重新录入，再关联那张订单。",
  "Reading the new paper orders…": "正在读取新的纸质订单…",
  "No answer from the system. Try again.": "系统没有回应，请再试一次。",
  "Closed by staff · entered again as order {orderNumber}, which carries its sale":
    "员工已关闭 · 已按纸质单重新录入为 {orderNumber} 号单，这笔销售记在新订单上",
  "Close as entered again": "记为已重新录入",
  "Enter it again above as a paper order from its slip, then link the new order here.":
    "请在上方按纸质单重新录入为纸质订单，再在这里关联新订单。",
  "Enter it again above as a paper order from its slip; a manager then links the new order here.":
    "请在上方按纸质单重新录入为纸质订单，再由经理在这里关联新订单。",
  "Entered again from its paper slip": "已按纸质单重新录入",
  "Paid during the outage; its payment wasn't recorded by {at}. The order stays open: enter it again from the paper slip on Counter order, where a manager links the new order to it. Don't charge again.":
    "停电/断网时已付款，但 {at} 前没有录入付款。这单仍保留：请在柜台点单按纸质单重新录入，再由经理在那里把新订单关联到这单。不要再收一次。",
  "Paper orders whose payment isn't recorded": "纸质订单付款还没录入",
  "{orders} taken during the outage. Record each from its paper slip on Counter order, or enter it again once its time has passed. Until then the sale isn't in the day's takings.":
    "停电/断网时收款的 {orders}还没录入付款。请在柜台点单按纸质单逐一录入；录入时间已过的，按纸质单重新录入。录入前这些销售不计入当天营业额。",
  "Go to Counter order": "前往柜台点单",
  "{minutes} min left: record the card-machine payment for the round entered by staff by {at}, or it is cancelled.":
    "还剩 {minutes} 分钟：请在 {at} 前为员工录入的这一轮记录刷卡机付款，否则会被取消。",
  "{minutes} min left: record the card-machine payment for the rounds entered by staff by {at}, or they are cancelled.":
    "还剩 {minutes} 分钟：请在 {at} 前为员工录入的这几轮记录刷卡机付款，否则会被取消。",
  "A round entered by staff is waiting for its card-machine payment. Record it by {at}; the kitchen starts once it is recorded.":
    "员工录入的一轮正在等待刷卡机付款。请在 {at} 前记录；记录后厨房才开始制作。",
  "{rounds} entered by staff are waiting for their card-machine payment. Record them by {at}; the kitchen starts once they are recorded.":
    "员工录入的{rounds}正在等待刷卡机付款。请在 {at} 前记录；记录后厨房才开始制作。",
  "{name}: not paid, no money was taken. It will be cancelled now (otherwise automatically); nothing is refunded.":
    "{name}：未付款，没有收取任何费用。现在会被取消（否则也会自动取消）；不会退款。",
  "{name}: not paid, no money was taken. It will be cancelled now (otherwise automatically at {at}); nothing is refunded.":
    "{name}：未付款，没有收取任何费用。现在会被取消（否则会在 {at} 自动取消）；不会退款。",
  "{hours} h ago": "{hours} 小时前",
  "{hours} h {rest} min ago": "{hours} 小时 {rest} 分钟前",
  "1 day ago": "1 天前",
  "{days} days ago": "{days} 天前",
  "paid {waited}": "{waited}已付款",
  "paid just now": "刚付款",
  "Paid {waited} · the guest is waiting. Accept it to send it to the kitchen":
    "{waited}已付款 · 顾客在等待。接单后会发送到厨房",
  "Accept now · paid {waited}. It is never refunded automatically. If it can't be made, use Can't make it · refund: the guest gets a full refund.":
    "请立即接单 · {waited}已付款。不会自动退款。如果做不了，请用“做不了 · 退款”，客人会全额退款。",
  "Accept now · paid {waited}. It is never refunded automatically. If it can't be made, use Refuse and refund: the guest gets a full refund.":
    "请立即接单 · {waited}已付款。不会自动退款。如果做不了，请用“拒单并退款”，客人会全额退款。",
  "Accept now · paid {waited}. It is never refunded automatically. If it can't be made, ask a manager to refuse it: the guest gets a full refund.":
    "请立即接单 · {waited}已付款。不会自动退款。如果做不了，请找经理拒单，客人会全额退款。",
  "Round {roundNumber} paid {waited} and still not accepted · open the order now: accept it, or turn it down there for a full refund":
    "第 {roundNumber} 轮 {waited}已付款，仍未接单 · 请立即打开订单：接单，或在订单里拒单并全额退款",
  "1 item is paid and waits for you to accept it. Accept it on the Orders page, or turn the round down there for a full refund.":
    "1 项客人已付款，等你接单。请在订单页接单，或在那里拒掉这一轮并全额退款。",
  "{count} items are paid and wait for you to accept them. Accept them on the Orders page, or turn the round down there for a full refund.":
    "{count} 项客人已付款，等你接单。请在订单页接单，或在那里拒掉这一轮并全额退款。",
  "This table can't be closed yet: a dish has not been served. Serve it, or resolve it on the Tables page, then close the table.":
    "这桌还不能关台：还有菜没上。请先上菜，或在“桌台”页处理这道菜，再关台。",
  "This paper slip is already recorded with order {number}. Nothing was sent or recorded. Open order {number2} in Orders. If this is a different slip, check the reference printed on it.":
    "这张纸质签购单已经录入在 {number} 号单里。这次没有发送，也没有录入。请在“订单”中打开 {number2} 号单。如果这是另一张签购单，请核对上面印的参考号。",
  "This paper slip is already recorded with another paper order. Nothing was sent or recorded. Find it in Orders. If this is a different slip, check the reference printed on it.":
    "这张纸质签购单已经录入在另一张纸质订单里。这次没有发送，也没有录入。请在“订单”中查找。如果这是另一张签购单，请核对上面印的参考号。",
  "This paper slip is already recorded with order {number}, so it was not recorded again. Open order {number2} in Orders. If this is a different slip, check the reference printed on it.":
    "这张纸质签购单已经录入在 {number} 号单里，这次没有再录入。请在“订单”中打开 {number2} 号单。如果这是另一张签购单，请核对上面印的参考号。",
  "This paper slip is already recorded with another paper order, so it was not recorded again. Find it in Orders. If this is a different slip, check the reference printed on it.":
    "这张纸质签购单已经录入在另一张纸质订单里，这次没有再录入。请在“订单”中查找。如果这是另一张签购单，请核对上面印的参考号。",
  "Amount paid": "已付金额",
  "Refund {amount} on the card machine, then record it above, under Refunds to make on the card machine.":
    "请先在刷卡机上退款 {amount}，再在上方“需要在刷卡机上办理的退款”里录入。",
  "Give back {amount} in cash, then record it above, under Cash to give back.":
    "请先退还现金 {amount}，再在上方“需要退还的现金”里录入。",
  "This paper slip is already recorded with order {number}. Nothing was sent or recorded. If this is the same sale, it is already in order {number2}: don't send it again. If the same slip also paid for this order, or it's another slip with the same reference, answer below and it is sent.":
    "这张纸质签购单已经录入在 {number} 号单里。这次没有发送，也没有录入。如果是同一笔销售，它已经在 {number2} 号单里，请不要再发送。如果同一张签购单也付了这单，或者是另一张参考号相同的签购单，请在下方回答，回答后即发送。",
  "This paper slip is already recorded with another order. Nothing was sent or recorded. If this is the same sale, find it in Orders and don't send it again. If the same slip also paid for this order, or it's another slip with the same reference, answer below and it is sent.":
    "这张纸质签购单已经录入在另一张订单里。这次没有发送，也没有录入。如果是同一笔销售，请在“订单”中找到它，不要再发送。如果同一张签购单也付了这单，或者是另一张参考号相同的签购单，请在下方回答，回答后即发送。",
  "These dishes are already in an order, so they were taken off this list. Nothing new was charged or recorded. Open it in Orders.":
    "这些菜已经在一张订单里，已从这份清单中拿掉。这次没有新的扣款，也没有新的录入。请在“订单”中查看。",
  "Some of these dishes are already in an order; they were taken off this list. What is left isn't in any order yet: send it as a new order and take its own payment. Nothing new was charged or recorded.":
    "其中一些菜已经在一张订单里，已从这份清单中拿掉。剩下的菜还不在任何订单里：请作为新订单发送，并另外收款。这次没有新的扣款，也没有新的录入。",
  "Some of these dishes are already in an order, and this tablet can't tell which. Nothing new was charged or recorded. Find that order in Orders and take its dishes off this list before sending again.":
    "其中一些菜已经在一张订单里，这台平板分不清是哪些。这次没有新的扣款，也没有新的录入。请先在“订单”中找到那张订单，把其中的菜从这份清单中拿掉，再发送。",
  "Already ordered as order {number}: every dish on this list is in it, so they were taken off the list. Nothing new was charged or recorded. Open it in Orders.":
    "已下单：{number} 号单，这份清单上的菜都在里面，已从清单中拿掉。这次没有新的扣款，也没有新的录入。请在“订单”中查看。",
  "Already ordered as order {number}. The dishes already in it were taken off this list; what is left isn't in any order yet: send it as a new order and take its own payment. Nothing new was charged or recorded.":
    "已下单：{number} 号单。已在其中的菜已从这份清单中拿掉；剩下的菜还不在任何订单里：请作为新订单发送，并另外收款。这次没有新的扣款，也没有新的录入。",
  "Already ordered as order {number}, and this tablet can't tell which dishes on this list are in it. Nothing new was charged or recorded. Open order {number2} in Orders and take its dishes off this list before sending again.":
    "已下单：{number} 号单，这台平板分不清清单上哪些菜在里面。这次没有新的扣款，也没有新的录入。请先在“订单”中打开 {number2} 号单，把其中的菜从这份清单中拿掉，再发送。",
  "The paper slip goes with that order and was cleared here, so it is never recorded twice. If the same slip also paid for what is left, tick the paper order again and answer when asked.":
    "这张纸质签购单属于那张订单，这里已清空，不会重复录入。如果同一张签购单也付了剩下的菜，请重新勾选纸质订单，并在询问时回答。",
  "This round is in, but its payment wasn't recorded: this paper slip is already recorded with another order. If this round is the same sale entered twice, don't record it: take this round off on Orders. If the same slip also paid for this round, or it's another slip with the same reference, answer below and record it.":
    "这一轮已经发送，但付款没有录入：这张纸质签购单已经录入在另一张订单里。如果这一轮是同一笔销售录了两次，请不要录入，在“订单”中撤下这一轮。如果同一张签购单也付了这一轮，或者是另一张参考号相同的签购单，请在下方回答并录入。",
  "This round is in, but its payment wasn't recorded: this paper slip is already recorded with order {number}. If this round is the same sale entered twice, don't record it: take this round off on Orders. If the same slip also paid for this round, or it's another slip with the same reference, answer below and record it.":
    "这一轮已经发送，但付款没有录入：这张纸质签购单已经录入在 {number} 号单里。如果这一轮是同一笔销售录了两次，请不要录入，在“订单”中撤下这一轮。如果同一张签购单也付了这一轮，或者是另一张参考号相同的签购单，请在下方回答并录入。",
  "This order is in, but its payment wasn't recorded: this paper slip is already recorded with another order. If this order is the same sale entered twice, don't record it: tell a manager, who closes it on Orders as entered again, linked to that order, once its time to record ends. If the same slip also paid for this order, or it's another slip with the same reference, answer below and record it.":
    "这张订单已经下单，但付款没有录入：这张纸质签购单已经录入在另一张订单里。如果这张订单是同一笔销售录了两次，请不要录入：告诉店长，等这单的录入时限过后，由店长在“订单”中把它按“已重新录入”关闭，关联到那张订单。如果同一张签购单也付了这单，或者是另一张参考号相同的签购单，请在下方回答并录入。",
  "This order is in, but its payment wasn't recorded: this paper slip is already recorded with order {number}. If this order is the same sale entered twice, don't record it: tell a manager, who closes it on Orders as entered again, linked to order {number2}, once its time to record ends. If the same slip also paid for this order, or it's another slip with the same reference, answer below and record it.":
    "这张订单已经下单，但付款没有录入：这张纸质签购单已经录入在 {number} 号单里。如果这张订单是同一笔销售录了两次，请不要录入：告诉店长，等这单的录入时限过后，由店长在“订单”中把它按“已重新录入”关闭，关联到 {number2} 号单。如果同一张签购单也付了这单，或者是另一张参考号相同的签购单，请在下方回答并录入。",
  "I took the dishes already in order {number} off this list":
    "我已把 {number} 号单里已有的菜从这份清单中拿掉",
  "I took the dishes already in that order off this list":
    "我已把那张订单里已有的菜从这份清单中拿掉",
  "Is this the slip already recorded with order {number}?":
    "这是已经录入在 {number} 号单里的那张签购单吗？",
  "Is this the slip already recorded with another order?":
    "这是已经录入在另一张订单里的那张签购单吗？",
  "Check the paper slip first. Your name is recorded with your answer. If this sale is already in that order, don't record it again.":
    "请先核对纸质签购单。你的回答会和你的名字一起记录。如果这笔销售已经在那张订单里，请不要再录入。",
  "Same slip, it also paid for this order": "同一张签购单，也付了这单",
  "Another slip with the same reference": "另一张签购单，参考号相同",
  "Request recorded for {total}. Nothing is refunded yet: a manager or the owner refunds it on the card machine and records it on the payment page.":
    "已记录 {total} 的退款申请。还没有退款：由店长或店主在刷卡机上退款，并在付款页记录。",
  "Refund of {amount}, in cash rounded to 5 cents": "退款 {amount}，现金按 5 分取整",
  "Refresh the payment and its refunds": "刷新这笔付款和退款",
  "Cash given back from the drawer": "从钱箱退还的现金",
  "Enter the amount taken back; it must be more than $0.00. Nothing was recorded.":
    "请输入收回的金额，必须大于 $0.00。没有记录。",
  "I confirm the guests have left and the table can be closed": "我确认顾客已离开，可以关台",
  "Signed in again. Opening this page with that sign-in…": "已重新登录。正在用这个登录打开本页…",
  "last read: paid": "上次读到：已付",
  "last read: nothing to pay": "上次读到：无需付款",
  "last read: {amount} to pay": "上次读到：待付 {amount}",
  "The bill changed after it was split: it is now {amount} for the whole table. Split it again before taking payments.":
    "分单以后账单有变化：现在整桌是 {amount}。请重新分单再收款。",
  // b18 (Owner 2026-11-14): Store setup in a few places, one save model.
  "Restore the last saved draft": "恢复上次保存的草稿",
  "Store details": "门店资料",
  "The name, address and phone customers see. A change is live as soon as you save it.":
    "顾客看到的店名、地址和电话，保存后立即生效。",
  "Receipts and tax numbers": "收据与税号",
  "The business name and tax numbers printed on receipts, and your privacy notice. A change is live as soon as you save it, for receipts issued from then on.":
    "收据上印的商家名称和税号，以及你的隐私声明。保存后立即生效，用于之后开出的收据。",
  "Kitchen setup": "厨房",
  "Whether every dish reaches this Store's Kitchen screen. A change is live at once, for orders confirmed from then on.":
    "每道菜是否都能送到本店的厨房屏。修改立即生效，用于之后确认的订单。",
  "Permissions and safety": "权限与安全",
  "The name, address and phone customers see.": "顾客看到的店名、地址和电话。",
  "The business name and tax numbers printed on receipts, and your privacy notice.":
    "收据上印的商家名称和税号，以及你的隐私声明。",
  "Whether every dish reaches this Store's Kitchen screen.": "每道菜是否都能送到本店的厨房屏。",
  "Receipts and tax numbers need the Owner's details": "收据与税号还需要店主填写",
  "Who besides you may change things: platform support, and approving your own changes when you run the business alone. Each change is live at once and is recorded.":
    "除了你，谁还能改动门店：平台支持；以及你一个人经营时，自己批准自己的修改。每项更改立即生效，并会留下记录。",
  "Settings that need approval": "需审批的设置",
  "Time zone, services, fees, tax, payment and receipt layout. A change here is saved as a draft first; it takes effect only after it is submitted, approved and published in the last step.":
    "时区、服务方式、费用、税务、付款和收据样式。这里的修改先存为草稿，在最后一步提交审批并发布后才生效。",
  "Store setup sections": "门店设置分区",
  ", where a change is live as soon as you save it.": "里修改，保存后立即生效。",
  "A draft is saved": "已存草稿",
  "Save as draft": "存为草稿",
  "Discard unsaved changes": "放弃未保存的修改",
  "What support changed or tried": "平台支持改过或试图改的",
  "Platform support hasn't changed or tried to change anything.":
    "平台支持没有改过、也没有试图改任何东西。",
  "Support looked at your Store once, last": "平台支持查看过你的门店 1 次，最近一次在",
  "Support looked at your Store {looks} times, last":
    "平台支持查看过你的门店 {looks} 次，最近一次在",
  "Show fewer": "收起",
  "View all {count} access records": "查看全部访问记录（{count} 条）",
  "View the access record": "查看访问记录",
  "Hide the access records": "收起访问记录",
  "Store name customers see (English)": "店名（英文）",
  "Store name customers see (Chinese)": "店名（中文）",
  "Store name customers see (French)": "店名（法文）",
  "For example “枫叶面馆 国王街店”.": "例如“枫叶面馆 国王街店”。",
  "For example “Maison des nouilles Érable – rue King”.":
    "例如“Maison des nouilles Érable – rue King”。",
  "Save and make live": "保存并生效",
  "Saved and live. Customers see these details the next time a page opens or refreshes, and receipts issued from now on use this name. Receipts already issued keep the name they were issued with.":
    "已保存并生效。顾客下次打开或刷新页面时会看到这些信息，从现在起开出的收据使用这个名称。已开出的收据保留开出时的名称。",
  "Someone saved new details since you opened this page. They have been reloaded — check them and save again.":
    "你打开此页面后有人保存了新的信息。已重新加载，请核对后再保存。",
  "Live since": "生效于",
  "Saved and live. Receipts issued from now on show these details; receipts already issued are not changed.":
    "已保存并生效。从现在起开出的收据会显示这些信息；已开出的收据不会更改。",
  "Saved. It is checked when the setup is submitted for approval.":
    "已保存。提交审批时会一并检查。",
  // b18 review: an open Store's approval steps, whole-log answers and the links that follow.
  "Time zone and business day": "时区和营业日",
  Services: "服务方式",
  "Fees, tax and payment": "费用、税务和付款",
  "Review and publish": "核对并发布",
  "step 4, Review and publish, under “Still needed”": "第 4 步“核对并发布”里的“还需要”",
  "step 4: Use the live Store’s settings": "第 4 步：使用门店当前的设置",
  "Not set yet ({where})": "还没有设置（{where}）",
  "The Store runs on {zone} today.": "门店现在使用{zone}。",
  "These are the services this Store is set up for. To stop or restart pickup for a while, use":
    "这些是本店设置提供的服务。要暂时停止或恢复自取，请用",
  "or pause ordering in": "或在",
  "; that is live at once and needs no approval.": "里暂停点单；这些立即生效，不需要审批。",
  "Still needed": "还需要",
  "These settings also carry the Store's address and phone. They are filled in from Store details: check them, save, choose “Use saved”, then save as draft.":
    "这份设置也要带上门店的地址和电话，已按“门店资料”填好：请核对、保存，选“使用已保存的”，再存为草稿。",
  "Address, contact details and payment settings: the ones the Store runs with today were set when it was installed and cannot be carried over. The address and phone are filled in from Store details under “Still needed” above, payment is in step 3; save each, choose “Use saved”, then save as draft.":
    "地址、联系方式和付款设置：门店现在用的是安装时设好的，不能直接带过来。地址和电话已在上面“还需要”里按“门店资料”填好，付款在第 3 步；逐项保存，选“使用已保存的”，再存为草稿。",
  "Opening hours and holidays are changed in": "营业时间和节假日在",
  "; the name, address and phone customers see in": "里修改；顾客看到的店名、地址和电话在",
  "These settings come from the saved Store setup draft.": "这些设置来自已存的门店设置草稿。",
  "Change them in Settings that need approval": "到“需审批的设置”里修改",
  "Opening hours are changed here. Saving them changes nothing else in Store setup; its other settings that need approval are under Settings that need approval.":
    "营业时间在这里修改。保存不会改动门店设置里的其他内容；其他需要审批的设置在“需审批的设置”里。",
  "Store setup, Permissions and safety": "门店设置的“权限与安全”",
  "Created from the saved setup draft. {value2} Once approved, you can publish it to the live Store.":
    "这次修改用已保存的设置草稿生成。{value2}批准后即可发布到门店。",
  "Kitchen setup in Store setup": "门店设置里的厨房",
  "The newest {shown} of {count} are listed here; every one is in the access records below.":
    "这里列出 {count} 条中最新的 {shown} 条；每一条都在下面的访问记录里。",
  "Showing {shown} of {total} records.": "已显示 {total} 条中的 {shown} 条。",
  "The earlier records could not be read. Try again.": "没能读取更早的记录，请再试一次。",
  "Show earlier records": "显示更早的记录",
  "Showing {shown} of {count} changes.": "已显示 {count} 项更改中的 {shown} 项。",
  "The earlier changes could not be read. Try again.": "没能读取更早的更改，请再试一次。",
  "Show earlier changes": "显示更早的更改",
  "Show all {count} changes": "显示全部 {count} 项更改",
  // b18 polish (Owner 2026-11-14): plainer Store setup places.
  "When it is on and there is no second person, you can approve your own refunds, prices, menus and other things that need approval.":
    "开启后，没有第二个人时你可以自己批准退款、价格、菜单等需要批准的事。",
  "What this covers": "具体包括哪些",
  "Now: {status}": "现在：{status}",
  "Filled in with the time zone the Store runs on today; saving the draft keeps it.":
    "已按门店现在使用的时区填好，存为草稿后保留。",
  "Filled in with the time zone and business day start the Store runs on today; saving the draft keeps them.":
    "已按门店现在使用的时区和营业日开始时间填好，存为草稿后保留。",
  "Filled in, not saved yet": "已填好，尚未保存",
  "Save as draft to keep them. Until then, publishing below counts them as not set, because it uses the saved draft.":
    "存为草稿后才会保留。在那之前，下方发布按已保存的草稿检查，仍把它们算作未设置。",
  "Change withdrawn. It can no longer be approved or published.":
    "这次修改已撤回，不能再批准或发布。",
  "Change declined. It can no longer be approved or published.":
    "这次修改已被拒绝，不能再批准或发布。",
  "Approval and publishing": "审批和发布",
  "A change cannot be created yet: the saved setup still has {value} not set: {setupMissing}. Set {value2}, save as draft, then come back here.":
    "还不能生成修改：已保存的设置里还有{value}没有设置：{setupMissing}。请设置{value2}，存为草稿后再回到这里。",
  "The Store’s settings changed after this setup was saved. Save as draft again (it then builds on the latest settings), then come back here.":
    "这份设置保存后，门店的设置又有了变化。请再存一次草稿（会以最新的设置为基础），然后回到这里。",
  "Everything saved in this setup is published. To change the Store again, change the setup, save as draft, then come back here.":
    "这份设置里保存的内容都已发布。要再次修改门店，请修改设置并存为草稿，然后回到这里。",
  "A new change cannot be created until this one is approved and published, or declined. Declining keeps it in the history; the person who made it can make a new change.":
    "在这次修改被批准并发布，或被拒绝之前，不能生成新的修改。拒绝后它仍留在记录里，提交人可以重新修改。",
  "If you run the business alone, turn on": "如果你一个人经营，可以开启",
  "to approve it yourself after confirming it is you.": "，验证身份后自己批准。",
  "Decline this change? It stays in the history and cannot be approved or published. The person who made it sees that it was declined{value}.":
    "要拒绝这次修改吗？它会留在记录里，不能再批准或发布。提交人会看到它被拒绝{value}。",
  "Withdraw this change": "撤回这次修改",
  "Withdraw this change? It stays in the history and can no longer be approved or published. The Store keeps running as it does today.":
    "要撤回这次修改吗？它会留在记录里，不能再批准或发布。门店继续按现在的设置运行。",
  "Check the settings again": "重新检查设置",
  "Check for approval updates": "查看最新审批情况",
  "Steps taken here, and the connection coming back, update this by themselves. What someone else does on another device, such as approving, declining or publishing, shows once you check.":
    "在这里完成的操作和网络恢复后，这里会自动更新。别人在其他设备上批准、拒绝或发布后，按“查看最新审批情况”才会显示。",
  "Earlier changes": "以前的修改",
  "Earlier changes could not be loaded just now. Check the connection and try again.":
    "暂时无法加载以前的修改。请检查网络后再试。",
  // b21 review: a history answer that is refused or cannot be read is not a connection problem.
  "This part of the earlier changes cannot be shown. Everything else keeps working as usual.":
    "这部分以前的修改无法显示。其他操作不受影响，可以照常继续。",
  "Create the change from the saved setup": "用已保存的设置生成修改",
  "Create the change again from the saved setup": "用已保存的设置重新生成修改",
  "The setup was saved again after this change was made, so what was saved since is not in it. Creating it again replaces this change with one that has it; nothing changes for customers yet.":
    "这次修改生成后，设置又保存过，之后保存的内容不在这次修改里。重新生成会用包含这些内容的新修改替换它；顾客那边暂时不会有变化。",
  "The setup was saved again after this change was sent, so what was saved since is not in the change waiting for approval. Creating it again replaces that change; the new one is then sent for approval again.":
    "这次修改提交后，设置又保存过，之后保存的内容不在等待批准的修改里。重新生成会替换它，新的修改需要重新提交审批。",
  "The setup was saved again after this change was approved, so what was saved since is not in it. Creating it again replaces the approved change; the new one has to be approved again before it is published.":
    "这次修改批准后，设置又保存过，之后保存的内容不在这次修改里。重新生成会替换已批准的修改，新的修改要重新批准后才能发布。",
  "Or send this change for approval as it is": "或者按现在的内容提交审批",
  "Or publish the approved change as it is": "或者按已批准的内容发布",
  "Change created from the saved setup, not yet sent for approval.":
    "已用保存的设置生成修改，尚未提交审批。",
  "Settings checked, not yet sent for approval.": "设置已检查，尚未提交审批。",
  "Sent for approval, waiting to be approved.": "已提交审批，等待批准。",
  "Change approved, waiting to be published.": "修改已批准，等待发布。",
  "Approved by you alone as sole operator, waiting to be published.":
    "已由你作为独立经营者单独批准，等待发布。",
  "Customers and staff see the new settings now.": "顾客和员工现在就能看到新的设置。",
  "{fee}: taxed differently (see Tax review)": "{fee}：计税方式改变（见“税务核对”）",
  "brand settings": "品牌设置",
  "Each setting is checked against the Store as it runs today. Nothing changes for customers yet.":
    "会对照门店现在的设置逐项检查。顾客那边暂时不会有变化。",
  "Send it for approval": "提交审批",
  "Another person with Owner access approves it, then it can be published. The Store keeps running as it does today until then.":
    "由另一位有店主权限的人批准后才能发布。在此之前，门店继续按现在的设置运行。",
  "Approve this change": "批准这次修改",
  "Once approved, it can be published. The Store keeps running as it does today until then.":
    "批准后就可以发布。在此之前，门店继续按现在的设置运行。",
  "Publish to the Store": "发布到门店",
  "Publishing makes these settings live at once: customers and staff see them straight away.":
    "发布后立即生效，顾客和员工马上就能看到新的设置。",
  "You withdrew the last change on": "你撤回了上一次修改（",
  "The last change was withdrawn on": "上一次修改已撤回（",
  "You declined the last change on": "你拒绝了上一次修改（",
  "The last change was declined on": "上一次修改已被拒绝（",
  "; it will not be published.": "），不会发布。",
  "A change made by someone else: ": "别人做的修改：",
  ".": "。",
  "Published on": "已发布于",
  "Nothing has been published yet.": "还没有发布过。",
  "{fee}: on ({services})": "{fee}：开（{services}）",
  "{fee}: off": "{fee}：关",
  "Open 1 day a week": "每周营业 1 天",
  "Open {open} days a week": "每周营业 {open} 天",
  "The order limits saved earlier": "之前保存的订单限制",
  "What changes when it is published": "发布后有哪些变化",
  "What this setup holds": "这份设置的内容",
  "Nothing changes: every setting is the same as the Store runs with today.":
    "不会有变化：每项设置都和门店现在的一样。",
  "Staying as they are: {list}.": "保持不变：{list}。",
  "Also filled in: {list}.": "也已填写：{list}。",
  "tax settings (see Tax review)": "税务设置（见“税务核对”）",
  "holidays and special hours": "节假日和特殊营业时间",
  "when it takes effect": "生效时间",
  "Still to take from the Store as it runs today: {list}. These are not changed in Store setup. Use them, then save as draft.":
    "还需要沿用门店现在的：{list}。这些不在门店设置里修改。请点下面的按钮沿用，然后存为草稿。",
  " This also replaces the opening hours in this setup with the live Store’s.":
    "这也会把这份设置里的营业时间换成门店现在的营业时间。",
  "Publishing changes the opening hours as shown above. To keep the hours the Store opens with today, use them and save as draft.":
    "发布会按上面所列改变营业时间。如果想保留门店现在的营业时间，请点下面的按钮沿用，然后存为草稿。",
  "time zone": "时区",
  "business day start": "营业日开始时间",
  services: "服务方式",
  "opening hours": "营业时间",
  "order limits": "订单限制",
  "1 thing needs fixing before this can be sent for approval or published.":
    "还有 1 项要处理，才能提交审批或发布。",
  "{count} things need fixing before this can be sent for approval or published.":
    "还有 {count} 项要处理，才能提交审批或发布。",
  "To make a new change, save as draft again (it then builds on the latest settings), then come back here.":
    "要做新的修改，请再存一次草稿（会以最新的设置为基础），然后回到这里。",
  "Change created from the saved setup.": "已用保存的设置生成修改。",
  "Settings checked.": "设置已检查。",
  "Sent for approval.": "已提交审批。",
  "Approved by you alone as sole operator.": "已由你作为独立经营者单独批准。",
  "Change approved.": "修改已批准。",
  "Published. Customers and staff see the new settings now.":
    "已发布，顾客和员工现在就能看到新的设置。",
  "Approve and publish it by": "请在",
  "; after that it has to be created again.": "前批准并发布，过后需要重新生成。",
  "Another person with Owner access must approve it, because you made this change.":
    "这次修改是你做的，需要另一位有店主权限的人批准。",
  "{day}: {times}": "{day}：{times}",
  // b20 (v15 live check of b19): Store setup's step 4 follow-ups.
  "Some changes on this page are not saved yet, so the steps here wait. Save as draft first; the change is then created from what you saved.":
    "这页上有修改还没保存，这里的步骤要等一等。请先存为草稿，之后会用保存的内容生成修改。",
  "You made this change to the Store": "这次修改是你做的",
  "this change to the Store": "这次修改",
  "Approve this change on my own": "自行批准这次修改",
  "Approve your own change to the Store": "批准你自己的修改",
  "Withdrawn by you": "已由你撤回",
  "What you had not saved before switching the language was not brought back: this setup was saved again in between. Make those changes again here.":
    "切换语言前没保存的修改没有恢复：这份设置在这期间又保存过。请在这里重新修改。",
  "Your changes that are not saved yet are kept after switching the language. Save as draft to keep them.":
    "切换语言后，还没保存的修改仍在这里。存为草稿后才会保留。",
  "Now {now} → changes to {value}": "现在{now} → 改为{value}",
  // b21 review: a setting put back to how the Store runs today names the values.
  "Now saved as {saved} → changes to {value}, as the Store runs today":
    "现在保存的是{saved} → 改为{value}，和门店现在一样",
  "Back to how the Store runs today. The saved draft changes:":
    "改回门店现在的样子。已保存的草稿改的是：",
  "{zone}, older setting ({place})": "{zone}，旧设置（{place}）",
  Montréal: "蒙特利尔",
  Nipigon: "尼皮贡",
  "Thunder Bay": "桑德贝",
  "Rainy River": "雷尼河",
  Yellowknife: "耶洛奈夫",
  "on ({services})": "开启（{services}）",
  "no order limits": "不限制订单",
  "the order limits saved earlier": "之前保存的订单限制",
  "the order limits the Store uses": "门店在用的订单限制",
  "the address the Store uses": "门店在用的地址",
  "the address saved in this setup": "这份设置里保存的地址",
  "the contact details the Store uses": "门店在用的联系方式",
  "the contact details saved in this setup": "这份设置里保存的联系方式",
  "the payment settings the Store uses": "门店在用的付款设置",
  "the payment settings saved in this setup": "这份设置里保存的付款设置",
  "the receipt layout the Store uses": "门店在用的收据样式",
  "the receipt layout chosen in this setup": "这份设置里选的收据样式",
  "the tax settings the Store uses": "门店在用的税务设置",
  "the tax settings chosen in this setup (see Tax review)":
    "这份设置里选的税务设置（见“税务核对”）",
  "Not saved yet": "尚未保存",
  "What is marked not saved yet goes into the change below only after you save as draft.":
    "标着“尚未保存”的设置，存为草稿后才会进入下面生成的修改。",
  // b22: Store setup review gaps.
  "Offline. Earlier changes load again by themselves once the connection is back.":
    "已离线。网络恢复后，以前的修改会自动重新加载。",
  "A change cannot be created yet: the business day start in this saved setup cannot be sent for approval. Put it back to {now} in {where}, save as draft, then come back here.":
    "还不能生成修改：这份已保存设置的营业日开始时间无法提交审批。请在{where}中改回{now}，存为草稿，再回到这里。",
  "The business day keeps starting at {now}, as the Store runs today, so past days and reports keep their boundaries.":
    "营业日开始时间保持门店现在的{now}，这样过去的营业日和报表才能保持界限。",
  "This setup starts the business day at {setup}. A Store that already runs keeps {now}, so past days and reports keep their boundaries; a change with {setup} cannot be sent for approval.":
    "这份设置把营业日开始时间设为{setup}。已经营业的门店要保持{now}，这样过去的营业日和报表才能保持界限；设为{setup}的修改无法提交审批。",
  "Put it back to {now}": "改回{now}",
  "{fee} is on, but which orders it applies to is not chosen yet. Choose them in {where}.":
    "{fee}已开启，但还没有选择适用于哪些订单。请在{where}中选择。",
  "{fee} is on, but its tax classification is not chosen yet. Choose one in {where}.":
    "{fee}已开启，但还没有选择税务分类。请在{where}中选择。",
  "{fee}: on, which orders it applies to is not chosen yet":
    "{fee}：开启，还没有选择适用于哪些订单",
  "{fee}: on, its tax classification is not chosen yet": "{fee}：开启，还没有选择税务分类",
  "Cannot be sent for approval": "无法提交审批",
  "Business day start: a change with {setup} cannot be sent for approval. A Store that already runs keeps {now}, so past days and reports keep their boundaries. Put it back to {now} in {where}.":
    "营业日开始时间：设为{setup}的修改无法提交审批。已经营业的门店要保持{now}，这样过去的营业日和报表才能保持界限。请在{where}中改回{now}。",
  "Needs fixing first": "需要先改正",
  "Standard rate": "标准税率",
  "This draft was not saved: 1 fee setting needs fixing first, see “Needs fixing first” below.":
    "这份草稿没有保存：有 1 处要先改正，见下方“需要先改正”。",
  "This draft was not saved: {count} fee settings need fixing first, see “Needs fixing first” below.":
    "这份草稿没有保存：有 {count} 处要先改正，见下方“需要先改正”。",
  "This draft was not saved: check the times, wait times and fees you changed; step 4, Review and publish, lists what to change under “Still needed”.":
    "这份草稿没有保存：请检查你改过的时间、等待时间和费用，第 4 步“核对并发布”里的“还需要”会列出要改的地方。",
  "Choose which orders the {fee} applies to.": "请选择{fee}适用于哪些订单。",
  "{method}: {before} → {after}": "{method}：{before} → {after}",
  "Save payment methods in {where}, choose the saved payment methods for this setup, then save as draft.":
    "请在{where}中保存付款方式，为这份设置选用已保存的付款方式，然后存为草稿。",
  "{locale} receipt template, version {revision}": "{locale}收据模板（第 {revision} 版）",
  "Guests get the receipt this store issues today.": "顾客拿到的是本店现在开出的收据。",
  "The receipt guests get. Choose which template this store uses.":
    "顾客拿到的收据。请选择本店使用哪个收据模板。",
  "None chosen yet (needed to publish)": "还没有选（发布前必须选）",
  "The template saved in this setup": "这份设置里保存的模板",
  "Checking the receipt template…": "正在核对收据模板…",
  "This template is not published for this store's language yet. The saved choice is kept.":
    "这个模板还没有发布本店语言的版本。已保存的选择不变。",
  "The check took too long. Choose the template again.": "核对时间太久，请重新选择模板。",
  "The template could not be checked. The saved choice is kept.":
    "暂时无法核对这个模板。已保存的选择不变。",
  "Saved receipt templates could not be loaded.": "暂时读不到已保存的收据模板。",
  "Edit receipt templates": "编辑收据模板",
  "A change cannot be created yet: in this saved setup, {fees}, which it does not offer. Untick them in {where}, or offer them in {services}, save as draft, then come back here.":
    "还不能生成修改：这份已保存设置里，{fees}，但本店没有提供这些服务。请在{where}中取消勾选，或在{services}中提供它们，存为草稿，再回到这里。",
  "{fee} applies to {modes}": "{fee}适用于{modes}",
  "The sales tax added to orders.": "订单上要加的销售税。",
  "Orders are taxed with the tax settings this store uses today.":
    "订单按本店现在用的税务设置计税。",
  "Orders are taxed with the tax settings in this setup.": "订单按这份设置里的税务设置计税。",
  "Orders are taxed with the tax settings this setup took in earlier, not the ones this store uses today. To use today's, go to {where}.":
    "订单按这份设置早先带入的税务设置计税，和本店现在用的不同。要改用现在的，请到{where}。",
  "Tax rates and tax names are in": "税率和税名在",
  ", where they are checked and changed.": "里查看和修改。",
  "Receipt templates": "收据模板",
  "What a receipt shows and how it is laid out. A template you save here reaches guests once it is chosen in Settings that need approval, step 3, and published.":
    "收据上显示哪些内容、怎样排版。在这里保存的模板，要在「需审批的设置」第 3 步选用并发布后，顾客才会拿到。",
  "{fee} applies to {modes} orders, but this setup does not offer {modes}. Untick {modes} for it in {where}, or offer {modes} in {services}.":
    "{fee}适用于{modes}订单，但这份设置没有提供{modes}。请在{where}中取消勾选{modes}，或在{services}中提供{modes}。",
  "{fee}: on for {modes}, which this setup does not offer":
    "{fee}：对{modes}开启，但这份设置没有提供{modes}",
  "Payment methods saved. Save as draft to keep them in this setup.":
    "付款方式已保存。存为草稿后，这份设置就会使用它们。",
  Guests: "顾客",
  "Which ways guests and staff can pay. Card payments also need the payment provider account set up before they work.":
    "顾客和员工可以用哪些方式付款。刷卡付款还需要先开通支付服务商账户才能使用。",
  "The payment methods were changed elsewhere. What is saved now is shown below; check it, then save again.":
    "付款方式刚在别处改过。下面显示的是现在保存的内容，请检查后再保存。",
  "The saved payment methods were read too long ago. Try again.":
    "已保存的付款方式读取时间太久，请重试。",
  "Payment methods could not be loaded. Your earlier save is safe.":
    "暂时读不到付款方式。之前保存的内容不受影响。",
  "The payment methods this store has now are not known yet.": "还不知道本店现在的付款方式。",
  "The store's payment methods are saved, but this setup does not use them yet.":
    "门店付款方式已保存，但这份设置还没采用。",
  "Use these payment methods": "采用这些付款方式",
  "This setup still uses the store's earlier payment methods.":
    "这份设置用的还是门店之前的付款方式。",
  "Use the current payment methods": "改用现在的付款方式",
  "Earlier payment save confirmed.": "之前的付款方式保存已确认。",
  "This store uses": "本店使用",
  "More receipt templates are saved than are listed here.":
    "还有更多已保存的收据模板没有列在这里。",
  "See them all in Receipts and tax numbers": "到收据与税号查看全部",
  "Save as draft to keep this choice.": "存为草稿后保留这个选择。",
  "Added to every order it applies to, and taxed.": "加在适用的每张订单上，要计税。",
  "Added to delivery orders, and taxed.": "加在配送订单上，要计税。",
  "Guests choose to tip. Tips go to staff and are generally not taxed.":
    "顾客自愿给小费。小费归员工，一般不计税。",
  "What guests pay on top of their food. Amounts and tip percentages are set in Store features; guests see a change only once this setup is published.":
    "顾客在菜品之外要付的钱。金额和小费比例在门店功能中设置；这份设置发布后，顾客才会看到变化。",
  "No tax classifications are set up for this Brand yet, so a service charge or delivery fee cannot be turned on here. Tips can still be turned on, and you can save the rest of this setup.":
    "这个品牌还没有设置税类，所以这里不能开启服务费或配送费。小费仍可开启，其他设置也可以保存。",
  ", then come back here.": "，然后回到这里。",
  "Tax classifications could not be loaded. Tips, and fees that are off, can still be saved.":
    "暂时读不到税类。小费和已关闭的费用仍可保存。",
  "This store does not offer delivery, so it charges no delivery fee.":
    "本店不提供配送，所以不收配送费。",
  "Charge it": "是否收取",
  "This store does not offer delivery. Turn the delivery fee off, or offer delivery in {where}.":
    "本店不提供配送。请关闭配送费，或在{where}中提供配送。",
  "Applies to": "适用于",
  "No services are chosen yet. Choose them in {where} first.":
    "还没有选服务方式。请先在{where}中选择。",
  "This store does not offer {modes}. Untick it here, or offer it in {where}.":
    "本店不提供{modes}。请在这里取消勾选，或在{where}中提供{modes}。",
  "The tax class is the Brand’s own choice; it has not been checked by a tax professional.":
    "税类由品牌自行选择，未经税务专业人士核对。",
  "Your role can't change this brand. Ask the owner, or sign in as a staff member who can. Your change is kept here until then.":
    "你的角色不能修改这个品牌。请找店主，或换有权限的员工登录。你的修改会一直保留在这里。",
  "Your role can't change allergens. Ask the owner or a manager.":
    "你的角色不能修改过敏原，请找店主或店长。",
  "Your role can't change products. Ask the owner or a manager.":
    "你的角色不能修改商品，请找店主或店长。",
  "Your role can't change recipes. Ask the owner or a manager.":
    "你的角色不能修改配方，请找店主或店长。",
  "Your role can't change menus. Ask the owner or a manager.":
    "你的角色不能修改菜单，请找店主或店长。",
  "Your role can't change prices. Ask the owner or a manager.":
    "你的角色不能修改价格，请找店主或店长。",
  "Your role can't change options. Ask the owner or a manager.":
    "你的角色不能修改选项，请找店主或店长。",
  "Your role can't record deliveries. Ask the owner or a manager.":
    "你的角色不能登记收货，请找店主或店长。",
  "Your role can't do this with waste records. Ask the owner or a manager.":
    "你的角色不能处理这条报损，请找店主或店长。",
  "Your role can't change inventory items. Ask the owner or a manager.":
    "你的角色不能修改库存品项，请找店主或店长。",
  "Your role can't do this step of the stock count. Ask the owner or a manager.":
    "你的角色不能做这一步盘点，请找店主或店长。",
  "Your role can't change stock locations. Ask the owner or a manager.":
    "你的角色不能修改库位，请找店主或店长。",
  "Your role can't do this step of the opening count. Ask the owner or a manager.":
    "你的角色不能做这一步期初盘点，请找店主或店长。",
  "Your role can't make choice groups. Ask the owner or a manager.":
    "你的角色不能新建规格组，请找店主或店长。",
  "Your role can't see the menu. Ask the owner or a manager.":
    "你的角色不能查看菜单，请找店主或店长。",
  "Your role can't change receipt styles. Ask the owner or a manager.":
    "你的角色不能修改收据样式，请找店主或店长。",
  "Your role can't choose the receipt style. The saved choice is kept. Ask the owner or a manager.":
    "你的角色不能选择收据样式。已保存的选择不变。请找店主或店长。",
  "Your role can't change receipt styles. An earlier save is kept. Ask the owner or a manager.":
    "你的角色不能修改收据样式。之前保存的内容不变。请找店主或店长。",
  "Your role can't change prices at this store. Ask the owner or a manager.":
    "你的角色不能修改本店价格，请找店主或店长。",
  "Your role can't see this store's tax settings. Ask the owner or a manager.":
    "你的角色不能查看本店的税务设置，请找店主或店长。",
  "Your role can't merge tables. Ask the owner or a manager.": "你的角色不能并桌，请找店主或店长。",
  "Your role can't move tables. Ask the owner or a manager.": "你的角色不能换桌，请找店主或店长。",
  "Your role can't print table QR codes. Ask the owner or a manager.":
    "你的角色不能打印桌台二维码，请找店主或店长。",
  "Your role can't change table QR codes. Ask the owner or a manager.":
    "你的角色不能更改桌台二维码，请找店主或店长。",
  "Your role can't change this store's tables. Ask the owner or a manager.":
    "你的角色不能修改本店的餐桌，请找店主或店长。",
  "Your role can't manage shared tablets or staff PINs. Ask the owner or a manager.":
    "你的角色不能管理共享平板或员工 PIN，请找店主或店长。",
  "Your role can't remake dishes. Ask a manager or the kitchen lead.":
    "你的角色不能重做菜品，请找店长或厨房主管。",
  "Your role can't see which dishes are served. Ask the owner or a manager.":
    "你的角色不能查看上菜进度，请找店主或店长。",
  "Your role can't use Tables. Ask the owner or a manager to give you access, or sign in as a staff member who has it.":
    "你的角色不能使用桌台。请店主或店长给你开通，或换有权限的员工登录。",
  "Your role can't change store setup. Nothing was saved. Ask the owner or a manager.":
    "你的角色不能修改门店设置，没有保存任何内容。请找店主或店长。",
  "Your role can't change these store details. Nothing was saved. Ask the owner or a manager.":
    "你的角色不能修改这些门店资料，没有保存任何内容。请找店主或店长。",
  "Your role can't set up {step}. Ask the owner to do this step.":
    "你的角色不能设置{step}。请让店主来完成这一步。",
  "Your role can't download reports. Ask the owner or a manager.":
    "你的角色不能下载报表，请找店主或店长。",
  "Your role can't do this in the kitchen. Ask a manager or the kitchen lead, or sign in as a staff member who can.":
    "你的角色不能在厨房做这项操作。请找店长或厨房主管，或换有权限的员工登录。",
  "Your role can't save this change. What you entered is kept here. Ask the owner or a manager, or sign in as a staff member who can.":
    "你的角色不能保存这项更改。你填写的内容仍保留在这里。请找店主或店长，或换有权限的员工登录。",
  "Your role can't check refunds, or your sign-in has ended. Sign in again; if it still doesn't work, ask the owner or a manager.":
    "你的角色不能查询退款，或你的登录已结束。请重新登录；如果仍然不行，请找店主或店长。",
  "The refund request is recorded but was not sent: your role can't send refunds, or this refund needs the owner's approval. Ask a manager to check it.":
    "退款申请已记录，但没有发送：你的角色不能发送退款，或这笔退款需要店主批准。请让店长查看。",
  "The refund was not sent: your sign-in has ended, or your role can no longer send refunds. Sign in again, then continue; if it still doesn't work, ask the owner or a manager.":
    "退款没有发送：你的登录已结束，或你的角色已不能发送退款。请重新登录后继续；如果仍然不行，请找店主或店长。",
  "(your role can't change it)": "（你的角色不能修改）",
  "Your role can't close orders. Ask the owner or a manager.":
    "你的角色不能关闭订单，请找店主或店长。",
  "Your role can't do this. Ask the owner or a manager.":
    "你的角色不能做这项操作，请找店主或店长。",
  "Your role can't cancel rounds. Ask the owner or a manager.":
    "你的角色不能取消轮次，请找店主或店长。",
  "Your role can't close tables. Ask the owner or a manager to close it.":
    "你的角色不能关台。请店主或店长关台。",
  "Your role can't change the kitchen setup. Ask the owner or a manager.":
    "你的角色不能修改厨房设置，请找店主或店长。",
  "Ask the owner or a manager to set this up.": "请店主或店长来设置。",
  "Ask the owner or a manager to fix this.": "请店主或店长来处理。",
  "Your role can't do this. Whether an item is offered is decided for the whole brand; kitchen and front-of-house staff can mark items sold out for today, and a manager can mark them sold out until further notice.":
    "你的角色不能做这项操作。是否提供商品由品牌决定；厨房和前台员工可以将商品标记为今天售罄，店长可以标记为售罄直至另行通知。",
  "You're signed in for kitchen work, which doesn't include this page. To use it, ask the owner or a manager, or sign in as a staff member who has it.":
    "你当前是厨房登录，不包括这个页面。要用这个页面，请找店主或店长开通，或换有权限的员工登录。",
  "Go to the kitchen": "去厨房屏",
  "Only the person who made this change, or the owner, can withdraw or decline it.":
    "只有提出这项更改的人或店主可以撤回或拒绝它。",
  "Your role can't approve this change, or you made it yourself. Someone else must approve it: the owner, or a manager who can approve changes.":
    "你的角色不能批准这项更改，或这项更改是你提出的。需要由别人批准：店主，或能批准更改的店长。",
  // b39 (v15 b38 sweep): tables and tickets from earlier days, and the closing alert on Tables.
  "Tables still open from earlier days": "较早营业日没关的桌",
  "All paid or nothing to pay; close each one when its guests have left":
    "都已付款或不用付款，客人离开后逐张关台",
  "{settled} paid, only to close": "{settled} 张已付款，只需关台",
  "{owing} still to pay: take the payment, or record that the guests left without paying":
    "{owing} 张还没付：收款，或登记客人未付离开",
  "{unknown} to check on Tables before closing": "{unknown} 张要先到桌台页看账单再关",
  "Check each bill on Tables: take the payment if it still owes, and close the table once its guests have left":
    "到桌台页逐张看账单：还没付的先收款，客人离开后关台",
  "Take the payment, or record that the guests left without paying, then close the table":
    "收款，或登记客人未付离开，然后关台",
  "From earlier days": "较早营业日",
  "{tables} from earlier days": "{tables}来自较早营业日",
  "These tables were opened on an earlier day and never closed. Open each one: take the payment, or record that the guests left without paying, then close it. Nothing is closed or written off by itself.":
    "这些桌是较早营业日开的，一直没关。逐桌打开：收款，或登记客人未付离开，然后关台。系统不会自动关台或核销。",
  "{tables} · not in today's figures": "{tables} · 不计入今天的数字",
  "Opened on an earlier day and never closed. On Tables, take the payment or record that the guests left without paying, then close each one. Nothing is closed or written off by itself.":
    "这些桌是较早营业日开的，一直没关。请在“桌台”里收款或登记客人未付离开，然后逐桌关台。系统不会自动关台或核销。",
  "Closing at {time}: {tables} still open. Take each table's payment and close it when the guests leave.":
    "{time} 打烊：还有 {tables}没关。请逐桌收款，客人走后关台。",
  "Closed at {time}: {tables} still open. Take the payment, or record that the guests left without paying, and close each table before the day ends at {end}.":
    "已于 {time} 打烊：还有 {tables}没关。请在营业日 {end} 结束前收款或登记客人未付离开，并逐桌关台。",
  "Closed at {time}: {tables} still open. Take the payment, or record that the guests left without paying, and close each table.":
    "已于 {time} 打烊：还有 {tables}没关。请收款或登记客人未付离开，并逐桌关台。",
  "The business day ends at {end}: {tables} still open. Take the payment, or record that the guests left without paying, and close each table.":
    "营业日 {end} 结束：还有 {tables}没关。请收款或登记客人未付离开，并逐桌关台。",
  // b39-2 (review): the closing reminder names earlier days' tables apart.
  "Before closing: today's tables are all paid": "打烊前：今天的桌都结完了",
  "After closing: today's tables are all paid": "打烊后：今天的桌都结完了",
  "Also open from earlier days: {tables} · {amount}, not in today's figures. On Tables, take the payment or record that the guests left without paying, then close each one.":
    "另有 {tables}是较早营业日开的，还没关 · {amount}，不计入今天的数字。请在“桌台”里收款或登记客人未付离开，然后逐桌关台。",
  "Also open from earlier days: {tables}, nothing owed. On Tables, close each one.":
    "另有 {tables}是较早营业日开的，还没关，没有欠款。请在“桌台”里逐桌关台。",
  // Batch 40: the Brand configuration panel (ORG-BRAND-DETAIL).
  "The request is invalid. Check the configuration fields.": "填写有误，请检查配置各项。",
  "Someone else changed this brand's configuration. Recover the change still waiting here, then refresh before making a new one.":
    "有人改过这个品牌的配置。请先恢复这里还在等待的更改，再刷新后做新的更改。",
  "The configuration can't be read just now. Refresh, or recover the change still waiting here.":
    "现在读不到配置。请刷新，或恢复这里还在等待的更改。",
  "It isn't known whether your change was saved. Recover it here; don't send it again.":
    "还不知道你的更改是否已保存。请在这里恢复它，不要重新提交。",
  "The brand or the person signed in changed. Go back to the brand and sign-in you started with to recover that change.":
    "品牌或登录的人变了。请回到原来的品牌和登录，再恢复那次更改。",
  "What's on screen is out of date. Refresh before making a new change.":
    "页面上的内容已过时。请先刷新，再做新的更改。",
  "Load the current saved configuration.": "载入当前已保存的配置。",
  "A change is still waiting to be confirmed. Recover it before making a new one.":
    "有一次更改还在等待确认。请先恢复它，再做新的更改。",
  "Saved configuration loaded.": "已载入保存的配置。",
  "No configuration has been saved. A published platform template and registered catalogue are required to create one.":
    "还没有保存过配置。需要一个已发布的平台模板和已登记的菜品目录才能创建。",
  "Configuration updated and refreshed.": "配置已更新并刷新。",
  "The previous operation did not apply changes. Refresh before trying again.":
    "上一次操作没有生效。请先刷新再试。",
  "Previous operation confirmed. Current configuration refreshed.":
    "上一次操作已确认，配置已刷新。",
  "The previous operation did not apply changes. You can try again.":
    "上一次操作没有生效，可以再试一次。",
  "Brand configuration": "品牌配置",
  "Offline. A change still waiting stays on this device until it can be recovered.":
    "已离线。还在等待的更改会保留在这台设备上，直到可以恢复。",
  "Refresh configuration": "刷新配置",
  "Recover original request": "恢复原来的更改",
  "Published platform template": "已发布的平台模板",
  "Platform template": "平台模板",
  "Choose a current published template": "选择一个当前已发布的模板",
  "Recorded template — unavailable for new selection": "已记录的模板 — 不能再新选",
  "Previously selected template — unavailable for new selection": "之前选过的模板 — 不能再新选",
  "{code}: {name}. Content revision {revision}.": "{code}：{name}。内容版本 {revision}。",
  "Locales: {locales}. Hard requirements: {required}. Allowed overrides: {overrides}.":
    "语言：{locales}。必填项：{required}。可改写项：{overrides}。",
  "Template effective from {from}; until {until}.": "模板生效时间：{from} 起，至 {until}。",
  open: "不限",
  "No current published template selected. A recorded historical link is preserved until you explicitly choose another.":
    "还没有选当前已发布的模板。在你另选之前，已记录的旧模板会保留。",
  "More published templates": "更多已发布的模板",
  "Create configuration draft": "创建配置草稿",
  "Catalogue: {catalogue}. Theme: not configured.": "菜品目录：{catalogue}。主题：未设置。",
  "Catalogue: register a catalogue, then refresh configuration. Theme: not configured.":
    "菜品目录：请先登记菜品目录，再刷新配置。主题：未设置。",
  "Default locale": "默认语言",
  "Allow override {value}": "允许改写 {value}",
  "Effective from (UTC)": "生效起始（UTC）",
  "Effective until (UTC, blank means open)": "生效截止（UTC，留空表示不限）",
  "Reason code": "原因代码",
  "Save configuration draft": "保存配置草稿",
  "Recorded state: {state}. Content version {version}. Revision {revision}.":
    "当前状态：{state}。内容版本 {version}。修订 {revision}。",
  "Linked catalogue and platform template. Theme: not configured. Publication checks run when you submit or publish.":
    "已关联菜品目录和平台模板。主题：未设置。提交或发布时会检查能否发布。",
  "Linked catalogue and platform template. Theme: recorded theme linked. Publication checks run when you submit or publish.":
    "已关联菜品目录和平台模板。主题：已关联记录的主题。提交或发布时会检查能否发布。",
  "Edit saved configuration": "编辑已保存的配置",
  "Supported locales: {locales}. Available locales are set by the linked template.":
    "支持的语言：{locales}。可选语言由关联的模板决定。",
  "Review valid until (UTC)": "审核有效期至（UTC）",
  "Choose a review deadline. Approval and publication must finish before this time.":
    "选择审核截止时间。批准和发布都要在这个时间之前完成。",
  "Approve independently": "由另一人批准",
  "Publish configuration": "发布配置",
  "Original review valid until (UTC):": "原审核有效期至（UTC）：",
  "Review expired. New approval or publication is unavailable; original recovery remains available.":
    "审核已过期。不能再批准或发布，但仍可恢复原来的更改。",
  "Approval and publication must finish before this deadline.":
    "批准和发布都要在这个截止时间之前完成。",
  "Configuration history": "配置记录",
  "No recorded configuration history.": "还没有配置记录。",
  "Revision {revision} · {state} · {recordedAt}": "修订 {revision} · {state} · {recordedAt}",
  "Older configuration history": "更早的配置记录",
  // b40 (v15 b39 live): Home counts tonight's tables apart from earlier days'.
  "Not counted: {tables} from earlier days": "不计入：{tables}来自较早营业日",
  "Not counted: {orders} from earlier days": "不计入：{orders}来自较早营业日",
  // b40: a dish taken off because it sold out says why, as the guest's page does.
  "Sold out · taken off the bill, not charged": "已售罄 · 已从账单删除，不收费",
  // b41 (v15 b40 live): the Brand pages' frame and its states, in staff words.
  "Loading Brand administration": "正在打开品牌管理",
  "Checking your current Brand access…": "正在确认你的品牌权限…",
  "Brand access required": "需要品牌权限",
  "Sign in with an account authorized to manage this Brand.": "请用有权管理这个品牌的账号登录。",
  "Brand administration unavailable": "暂时打不开品牌管理",
  "Brand access could not be confirmed. Retry to load current access.":
    "暂时无法确认你的品牌权限。请点“重新确认品牌权限”再试。",
  "Reconnect and refresh access before continuing. Pending requests remain available for recovery.":
    "请连上网络并重新确认权限后再继续。还没完成的操作会保留，可以稍后继续。",
  "Brand not found": "找不到这个品牌",
  "This Brand address is unavailable.": "这个品牌的地址打不开。",
  "Brand access changed": "品牌权限有变化",
  "The current Brand or account changed. Refresh access before continuing.":
    "当前的品牌或账号已经变了。请重新确认权限后再继续。",
  "Session result unknown": "不确定登录状态",
  "Refresh access to determine the current session before continuing.":
    "请重新确认权限，看清当前的登录状态后再继续。",
  "Brand administration": "品牌管理",
  "Brand configuration and catalog source": "品牌配置和菜单来源",
  "Verify your identity": "请验证身份",
  "Sign-out result unknown": "不确定是否已退出登录",
  "Verify with a fresh sign-in and TOTP challenge before managing this Brand.":
    "管理这个品牌前，请重新登录并输入验证器上的动态验证码。",
  "Business access is hidden. Retry sign-out with this session; its local access may already be revoked.":
    "业务内容已隐藏。请再试一次退出登录；这台设备上的访问可能已经取消。",
  "Verify identity": "验证身份",
  "Retry sign out": "再试一次退出登录",
  "Sign in securely": "安全登录",
  "Refresh Brand access": "重新确认品牌权限",
  "Brand administration disabled": "品牌管理不可用",
  "This session has no available Brand administration entry.":
    "你现在的登录没有可用的品牌管理入口。",
  "Brand session": "品牌登录",
  "Brand status: {status}": "品牌状态：{status}",
  "Renew session": "重新登录",
  "Store assignments": "门店归属",
  "Store assignment management requires an authorized Store workspace.":
    "管理门店归属需要在有权限的门店工作台里操作。",
  "Open Store workspace": "打开门店工作台",
  "Accept a Brand invitation": "接受品牌邀请",
  "Have an invitation?": "收到邀请了吗？",
  "Enter the invitation code from your administrator to continue with secure sign-in.":
    "输入管理员给你的邀请码，然后安全登录。",
  "Invitation code": "邀请码",
  "Starting invitation sign-in…": "正在用邀请码登录…",
  "Continuing to secure sign-in…": "正在前往安全登录…",
  "Enter the complete 43-character invitation code.": "请输入完整的 43 位邀请码。",
  "Offline. Reconnect, then enter your invitation code again.":
    "网络已断开。请连上网络后重新输入邀请码。",
  "Invitation sign-in is unavailable. Re-enter your code to try again.":
    "暂时无法用邀请码登录。请重新输入邀请码再试。",
  "The result is unknown. No retry was sent. Start again when you are ready to retry.":
    "不确定刚才是否成功，系统没有自动重试。准备好后请点“重新开始”。",
  "Your code is cleared when you continue.": "继续后，输入的邀请码会被清除。",
  "Accept invitation": "接受邀请",
  "Cancel invitation sign-in": "取消邀请码登录",
  "Start again": "重新开始",
  "Clear invitation code": "清除邀请码",
  Brands: "品牌",
  "Choose a Brand you are currently authorized to administer.": "选择一个你现在有权管理的品牌。",
  "Brand access": "品牌权限",
  "Brand list expired. Refresh before choosing.": "品牌列表已过期。请先刷新再选择。",
  "Current authorized Brands": "你现在有权管理的品牌",
  "Checking current Brand access…": "正在确认品牌权限…",
  "Recent verification is required before choosing a Brand.": "选择品牌前，需要先重新验证身份。",
  "Sign in to load your authorized Brands.": "登录后才能看到你有权管理的品牌。",
  "Offline. Reconnect and refresh before choosing.": "网络已断开。请连上网络并刷新后再选择。",
  "This session already has a different Brand selection. Renew your session to choose again.":
    "你这次登录已经选了另一个品牌。请重新登录后再选。",
  "Selection result unknown. Refresh to recover the actual session selection.":
    "不确定是否已选好品牌。请刷新，看实际选中的是哪个。",
  "Sign-out result unknown. Retry sign out; this session cannot authorize new actions.":
    "不确定是否已退出登录。请再试一次退出登录；这次登录已不能再做新的操作。",
  "Brand access could not be confirmed. Refresh to retry.":
    "暂时无法确认你的品牌权限。请刷新再试。",
  "Refresh Brands": "刷新品牌列表",
  "Continue with the selected Brand": "继续管理已选的品牌",
  "Authorized Brands": "有权管理的品牌",
  "No Brands on this page": "这一页没有品牌",
  "No currently authorized Brand appears in this scanned page. Continue to the next page.":
    "这一页没有你现在有权管理的品牌。请看下一页。",
  "No currently authorized Brand appears on this page.": "这一页没有你现在有权管理的品牌。",
  "Default locale {locale}": "默认语言 {locale}",
  "More Brands": "更多品牌",
  "Store totals, Catalogue, Theme and configuration summaries are not available in this discovery view.":
    "这里只用来选品牌，看不到门店汇总、菜单、外观和配置概要。",
  // Batch 55 (v15 b54 live): a table checking out or paid takes no staff round.
  "Table {table}'s bill is paid, so no more rounds can be added to it. If the guests want to order more, close the table and press Cleaned, then take their order: it starts a new bill.":
    "{table} 号桌的账单已付清，不能再加单。客人如还要点，请先关台，再按“已清洁”，然后为他们点单：这会开一张新账单。",
  "Table {table} is checking out, so no round can be added to its bill. If the guests want to order more, press Cancel checkout on the table before anyone pays. Once someone has paid, finish the checkout, close the table and press Cleaned, then take their order as a new bill.":
    "{table} 号桌正在结账，不能再往这张账单加单。客人如还要点，在有人付款前请在这桌按“取消结账”。如果已经有人付款，请先结完账、关台并按“已清洁”，再为他们点单，算作一张新账单。",
  "No round can be added for this table now": "这桌现在不能加单",
  // Batch 58 (v15 b57 live): the refusal's next step is on the table's panel on Tables.
  "Open table {table} on Tables": "在桌台页打开 {table} 号桌",
  "Nothing was sent or charged, and this order is still here.":
    "没有下单，也没有收款；这张单还在这里。",
  // Batch 56 (v15 b55 live): after a refused send, until the table takes a round again.
  "{store} · Dine-in · no round can be added to this table now":
    "{store} · 堂食 · 这桌现在不能加单",
  "About {value} before tax.": "税前约 {value}。",
  "Check the table again": "再查看一次这桌",
  "Checking the table…": "正在查看这桌…",
  // Batch 61 (v15 b60 live): refunds said plainly on Orders and on a table's payment.
  "{amount} on its way": "退回中 {amount}",
  "Fully refunded": "已全部退款",
  "Refund not sent yet": "退款未发出",
  "Refund to make on the card machine": "退款待在刷卡机上办理",
  "Tables merged into this one": "并入本桌的其他桌",
  "Whole bill paid": "整桌账单实付",
  // Batch 62 (v15 b61 live): a merged table's order on Orders.
  "Merged into {table}. Its rounds are on that table's bill and were paid there.":
    "已并入 {table}。本单各轮记在该桌账单上，已在那里付清。",
  "Merged into {table}. Its rounds are on that table's bill and are paid there.":
    "已并入 {table}。本单各轮记在该桌账单上，在那里结账。",
  "Merged into another table. Its rounds are on that table's bill and were paid there.":
    "已并入另一桌。本单各轮记在该桌账单上，已在那里付清。",
  "Merged into another table. Its rounds are on that table's bill and are paid there.":
    "已并入另一桌。本单各轮记在该桌账单上，在那里结账。",
  // Batch 62: a paid table bill refunded afterwards, on Tables.
  "Fully refunded. Close the table when the guests have left.": "已全部退款。客人离开后关台。",
  "Fully refunded · close when the guests leave": "已全部退款 · 客人走后关台",
  // Batch 64 (v15 b62 live, S62 E): a paid table bill refunded afterwards reads as refunded.
  "Bill for table {table}": "{table} 号桌账单",
  "Print bill": "打印账单",
  "Being refunded in full. Close the table when the guests have left.":
    "正在全部退款。客人离开后关台。",
  "Paid, part of it refunded. Close the table when the guests have left.":
    "已付款，部分已退款。客人离开后关台。",
  "No new rounds on a refunded bill. New dishes start a new bill once the table is closed.":
    "已退款的账不能再加菜。关台后再点，会开一张新账单。",
  "Fully refunded at the table": "已在桌上全部退款",
  // Batch 64: the hours editor closes, and says plainly why the saved hours were not read.
  "Close without saving?": "不保存就关闭？",
  "Close without saving? The changes you made here are not saved.":
    "不保存就关闭？你在这里做的修改还没有保存。",
  "Close without saving": "不保存，关闭",
  "Keep editing": "继续修改",
  "The saved hours couldn't be read just now. Nothing was changed. Try again.":
    "暂时读不到已保存的营业时间。没有任何改动。请重试。",
  "The saved hours couldn't be opened with this sign-in. If you were signed out, sign in again; otherwise ask an Owner for access to opening hours. Nothing was changed.":
    "用当前登录打不开已保存的营业时间。如果你已被登出，请重新登录；否则请让店主给你营业时间的权限。没有任何改动。",
  "Your sign-in on this screen has ended, so the saved hours weren't opened. Sign in again, then open them here. Nothing was changed.":
    "这台设备上的登录已结束，所以没有打开已保存的营业时间。请重新登录，再到这里打开。没有任何改动。",
  // Batch 65 (v15 b64 live, S64 A/B, order 79, TM2): refunds said truthfully on Tables and Orders.
  "Being refunded · close when the guests leave": "退款中 · 客人走后关台",
  "Part refunded · close when the guests leave": "部分已退款 · 客人走后关台",
  "Being refunded at the table": "在桌上付的款正在退回",
  "Part refunded at the table · cash": "已在桌上部分退款 · 现金",
  "Part refunded at the table · guest's phone": "已在桌上部分退款 · 客人手机",
  "Part refunded at the table · split bill": "已在桌上部分退款 · 分单",
  "Part refunded at the table · card machine": "已在桌上部分退款 · 刷卡机",
  "{channel} leaves out {orders} ({amount}) taken and given back the same day. Settlement counts them in its {channel} taken and refunded, so both read {amount} more there; Net taken is the same.":
    "{channel}没有算当天收款又全部退回的 {orders}（{amount}）。结算把它们算进{channel}的实收和退款，所以那两项都多 {amount}；净实收相同。",
  "Reports lists {orders} ({amount}) taken and given back the same day on a separate line, so its {channel} taken and refunded each read {amount} less than here. Net taken is the same.":
    "报表把当天收款又全部退回的 {orders}（{amount}）单独列为一行，所以报表的{channel}实收和退款都比这里少 {amount}。净实收相同。",
  // Batch 70 (DEC-COMP-REVERSAL, runbook G15): a manager undoes a comp made by mistake.
  "Comped by mistake": "免单操作错了",
  "Comped the wrong dish": "免错了菜",
  "Dish taken off the bill": "菜已从账单取消",
  "Only a manager can undo a comp or discount.": "只有店长可以撤销免单或折让。",
  "This table has paid. Its comps stay as they are.": "这桌已经付款，免单保持不变。",
  "This comp was already undone. Refresh the order.": "这笔免单已经撤销。请刷新订单。",
  Undone: "已撤销",
  "Undo comp": "撤销免单",
  "Undo discount": "撤销折让",
  "{dish}: {amount} goes back on the bill. The comp stays on the record, marked undone.":
    "{dish}：{amount} 重新算回账单。免单记录保留，标为已撤销。",
  "Undo · bill goes up {amount}": "撤销 · 账单增加 {amount}",
  // WP-2423 batch 70 (DEC-PAPER-SLIP-AMOUNT): the amount a paper slip actually took.
  "Amount on the card machine slip ($)": "刷卡机签购单上的金额（$）",
  "Cash taken, from the slip ($)": "纸单上收的现金（$）",
  "Copy the total from the slip. If it differs from the order, the difference is recorded in your name so the day's totals match; more than $5.00 is recorded by a manager. Don't change the dishes.":
    "照纸单抄总额。和订单不一样时，差额以你的名字记下，当天的合计才对得上；差额超过 $5.00 由经理录入。不要改菜品。",
  "If the slip differs from the order, why": "纸单和订单不一样的原因",
  "A price changed since the slip was written": "写纸单后价格改过",
  "Charged the wrong amount": "刷错了金额",
  "Took the wrong amount": "收错了金额",
  "The amount on the slip is different from the order. Choose why below, then record it. Don't change the dishes.":
    "纸单上的金额和订单不一样。请在下面选原因，再录入。不要改菜品。",
  "The order comes to {totalMinor}, and the slip says a different amount. Choose why below, then record it. Don't change the dishes.":
    "订单是 {totalMinor}，纸单上的金额不一样。请在下面选原因，再录入。不要改菜品。",
  "The slip differs from the order by more than $5.00, so a manager records it. Give the slip to a manager: they record it on Orders, under Sent, not paid yet. Don't charge the guest again.":
    "纸单和订单相差超过 $5.00，要由经理录入。请把纸单交给经理，经理在“订单”的“已发送、未付款”里录入。不要再向客人收款。",
  "The order comes to {totalMinor}; the slip differs by more than $5.00, so a manager records it. Give the slip to a manager: they record it on Orders, under Sent, not paid yet. Don't charge the guest again.":
    "订单是 {totalMinor}，纸单相差超过 $5.00，要由经理录入。请把纸单交给经理，经理在“订单”的“已发送、未付款”里录入。不要再向客人收款。",
  "Paper slips that differ": "和订单不一样的纸单",
  "1 paper order's slip took another amount than the order. Recorded with who and why.":
    "1 张纸单收的金额和订单不一样。已记下是谁录入、为什么。",
  "{count} paper orders' slips took another amount than the order. Recorded with who and why.":
    "{count} 张纸单收的金额和订单不一样。已记下是谁录入、为什么。",
  // WP-2423 batch 70 review (DEC-PAPER-SLIP-AMOUNT): Reports, tonight and order detail.
  "Paper slips that took another amount · {orders}": "收款和订单不一样的纸单 · {orders}",
  "(on the card machine batch and in the drawer, not in Net taken)":
    "（在刷卡机批次和钱箱里，不算在净实收里）",
  "Paper slips that took another amount": "收款和订单不一样的纸单",
  "The paper slip took {slip} ({difference} against the order's {order}) · {method} · {reason}. Recorded by {name}{manager}. The order and its payment stay {order}.":
    "纸单收了 {slip}（比订单的 {order} {difference}）· {method} · {reason}。录入人：{name}{manager}。订单和付款仍是 {order}。",
  " (a manager, above $5.00)": "（经理录入，超过 $5.00）",
  // WP-2423 batch 70 review (runbook gap G5): a paper order already handed over during the outage.
  "Already made and served during the outage": "停电/断网时已做好并上桌",
  "Already made and handed over during the outage": "停电/断网时已做好并交给客人",
  "The kitchen and the table's order finish it by themselves, in your name. Leave it unticked if the guests are still waiting for it.":
    "厨房和这桌的订单会以你的名字自动收尾。客人还在等这些菜就不要勾。",
  "The kitchen and Pickup finish it by themselves, in your name. Leave it unticked if the guest is still waiting for it.":
    "厨房和取餐页会以你的名字自动收尾。客人还在等就不要勾。",
  "Served at (store time, from the paper order)": "上桌时间（门店时间，以纸质订单为准）",
  "Recorded after the outage as already served. The kitchen and the table's order finish it by themselves within a minute; nothing to tap.":
    "已按停电/断网时已上桌补录。厨房和这桌的订单会在一分钟内自动收尾，不用再点。",
  "Recorded after the outage as already handed over. The kitchen and Pickup finish it by themselves within a minute; nothing to tap.":
    "已按停电/断网时已交给客人补录。厨房和取餐页会在一分钟内自动收尾，不用再点。",
  "Recorded as already served. The kitchen and the table's order finish it by themselves within a minute; nothing to tap.":
    "已记为已上桌。厨房和这桌的订单会在一分钟内自动收尾，不用再点。",
  "It could not be marked as already served. Finish it by hand: mark it done in Kitchen and served on the table.":
    "没能记为已上桌。请手动收尾：在厨房标记做好，在桌台标记已上菜。",
  "It could not be marked as already handed over. Finish it by hand: mark it done in Kitchen and handed over in Pickup.":
    "没能记为已交给客人。请手动收尾：在厨房标记做好，在取餐页标记已交付。",
  // WP-2423 batch 72 (DEC-PAPER-SLIP-AMOUNT for table bills): a table paid on paper whose slip
  // took another amount than the bill.
  "Copy the total from the slip. If it differs from the bill, the difference is recorded in your name so the day's totals match; more than $5.00 is recorded by a manager. Don't change the dishes.":
    "照纸单抄总额。和账单不一样时，差额以你的名字记下，当天的合计才对得上；差额超过 $5.00 由经理录入。不要改菜品。",
  "If the slip differs from the bill, why": "纸单和账单不一样的原因",
  "The bill comes to {totalMinor}, and the slip says a different amount. Choose why under the slip's amount, then record it. Don't change the dishes.":
    "账单是 {totalMinor}，纸单上的金额不一样。请在纸单金额下面选原因，再录入。不要改菜品。",
  "The bill comes to {totalMinor}; the slip differs by more than $5.00, so a manager records it. Give the slip to a manager: they record it here, at this table's checkout. Don't charge the guests again.":
    "账单是 {totalMinor}，纸单相差超过 $5.00，要由经理录入。请把纸单交给经理，经理在这张桌的结账里录入。不要再向客人收款。",
  "Check the amount copied from the slip: it can't be more than twice the bill, and cash is in 5 cents. Nothing was recorded.":
    "请核对从纸单抄的金额：不能超过账单的两倍，现金要以 5 分为单位。这次没有记下任何内容。",
  "The paper slip took": "纸单实收",
  "Difference, recorded with why": "差额（连同原因记下）",
  "Table {table}: paid on paper, recorded at the bill's {amount}. The slip took {slip}; the difference is recorded with why.":
    "{table} 号桌：纸单付款已按账单 {amount} 记下。纸单实收 {slip}，差额已连同原因记下。",
  "Table {table}: {amount} cash received.": "{table} 号桌：已收现金 {amount}。",
  "Recorded as paid (the bill)": "按账单记为已付",
  "Paid, to give back in cash": "已付款，待退还现金",
  "Paid, to refund on the card machine": "已付款，待在刷卡机上退款",
  "Partly refunded, rest to give back in cash": "部分退款，其余待退还现金",
  "Partly refunded, rest to refund on the card machine": "部分退款，其余待在刷卡机上退款",
  "Waiting for staff to give back {amount} in cash from the drawer and record it on the order.":
    "等待员工从钱箱退还现金 {amount}，并在订单上记录。",
  "Waiting for staff to refund {amount} on the card machine and record it on the order.":
    "等待员工在刷卡机上退款 {amount}，并在订单上记录。",
  // Batch 76 (polish-orders-workbench): Orders list, side panel, full page and take-payment panel.
  "1 more from an earlier day isn't listed here. It is on a later page, under the day it was ordered.":
    "另有 1 张较早营业日的订单没有列在这里，在后面的页里、它下单那天的日期下。",
  "{count} more from earlier days aren't listed here. They are on later pages, under the day they were ordered.":
    "另有 {count} 张较早营业日的订单没有列在这里，在后面的页里、各自下单那天的日期下。",
  "Taking payment at the table · don't prepare yet": "在桌边收款 · 先不要制作",
  " Don't prepare it yet: the guest's phone payment was stopped so it can be taken at the table, and nothing was charged on it. Take it below on the card machine or in cash; their phone can't pay this round any more.":
    " 先不要制作：顾客的手机付款已停止，改在桌边收款，手机上没有扣款。请在下方用刷卡机或现金收款；顾客的手机已不能再付这一轮。",
  "Refunded {total} across the ways it was paid: {parts}.":
    "已按原付款方式共退款 {total}：{parts}。",
  "{amount} online": "线上 {amount}",
  "{amount} on the card machine": "刷卡机 {amount}",
  "{amount} in cash": "现金 {amount}",
  " · {amount} to give back in cash": " · 需从钱箱退还现金 {amount}",
  "Round {sequence} cash not given back yet": "第 {sequence} 轮现金尚未退还",
  "Taking payment at the table · cancelled automatically at {at} unless paid":
    "在桌边收款 · 若未付款将于 {at} 自动取消",
  // Batch 76 (polish, tables panel and checkout).
  "Check the amount and the time against the paper slip first. Once recorded, only a manager can refund it.":
    "请先对照纸单核对金额和时间。记下以后不能修改，只能由店长退款。",
  "Choose why the slip differs to take payment": "先选纸单金额不同的原因再收款",
  "A guest just opened table {table} by scanning its QR code. It has been read again.":
    "顾客刚扫桌上的二维码为 {table} 号桌开了台，已重新读取。",
  "Another staff member just opened table {table}. It has been read again.":
    "另一位员工刚为 {table} 号桌开了台，已重新读取。",
  "{dish} was comped: taking it off undoes its comp too. Both are recorded.":
    "{dish}已免单：删掉它会一起撤销免单，两者都会被记录。",
  "{count} of these dishes were comped: taking them off undoes their comps too. Both are recorded.":
    "其中 {count} 道菜已免单：删掉它们会一起撤销免单，两者都会被记录。",
  "The bill stays the same: this dish is charged nothing now. Take it off the bill and have the kitchen stop it?":
    "账单金额不变：这道菜现在不收费。要把它从账单删掉，并让厨房停做吗？",
  "The bill stays the same: these dishes are charged nothing now. Take them off the bill and have the kitchen stop them?":
    "账单金额不变：这些菜现在不收费。要把它们从账单删掉，并让厨房停做吗？",
  "Yes, take it off": "确定删掉",
  "Yes, take them off": "确定删掉",
  "Closing out {rounds} refunds {online} to the guest online{value}.":
    "结束{rounds}将在线向顾客退款 {online}{value}。",
  "Staff still refund {machine} on the card machine and give back {cash} in cash from the drawer.":
    "另需在刷卡机上退款 {machine}，并从钱箱退还现金 {cash}。",
  "Staff still refund {machine} on the card machine.": "另需在刷卡机上退款 {machine}。",
  "Staff still give back {cash} in cash from the drawer.": "另需从钱箱退还现金 {cash}。",
  // b76 polish (payments, settlement, counter).
  "Paid in cash at the table. Its refunds are given back in cash from the drawer, in whole nickels (rounded to 5 cents), and recorded on the order; they count on the day they are given back.":
    "在餐桌边用现金付款。退款从钱箱以现金退还（按 5 分取整），并在订单上记录；按退还当天计入。",
  "Cash rounding on payments {roundingMinor}": "付款的现金取整 {roundingMinor}",
  "Not counting {amount} of paper slips that took another amount than their orders, which is in Card machine net and Net cash.":
    "不含收款和订单不一样的纸单差额 {amount}，这笔钱算在刷卡机净实收和现金净实收里。",
  "No change": "无需找零",
  "No change to give.": "无需找零。",
  "Cash recorded. No change. Sent to the kitchen.": "现金已记录。无需找零。已送到厨房。",
  "Cash recorded. No change. It is not in the kitchen yet: accept it in Orders now (or ask a manager to); an order that isn't accepted in time expires and the cash must be given back.":
    "现金已记录。无需找零。还没送到厨房：请现在在“订单”里接单（或请店长接单）；没有及时接单的订单会过期，现金要退还给客人。",
  "The payment wasn't recorded: the slip amount {slip} is more than twice the order's {totalMinor}. Check the amount copied from the slip, then record it again.":
    "付款没有记录：纸单金额 {slip} 超过订单金额 {totalMinor} 的两倍。请核对从纸单抄下的金额，再重新记录。",
});
