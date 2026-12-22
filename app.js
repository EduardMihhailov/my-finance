const Finance = {
    data: {
        bank: 0,
        cash: 0,
        transactions: [],
        payments: [], debts: []
    },

    load() {
        const saved = localStorage.getItem("myFinanceData16");
        if (saved) {
            this.data = JSON.parse(saved);
            if (!Array.isArray(this.data.payments)) this.data.payments = [];
            if (!Array.isArray(this.data.debts)) this.data.debts = [];
        }
    },

    save() {
        localStorage.setItem(
            "myFinanceData16",
            JSON.stringify(this.data)
        );
    },

    setBalance(bank, cash) {
        this.data.bank = Math.round(Number(bank) * 100);
        this.data.cash = Math.round(Number(cash) * 100);
        this.save();
    },

    addTransaction(type, amount, category, account, date) {
        const cents = Math.round(Number(amount) * 100);

        if (!Number.isFinite(cents) || cents <= 0) {
            return false;
        }

        if (!["income", "expense"].includes(type)) {
            return false;
        }

        if (!["bank", "cash"].includes(account)) {
            return false;
        }

        this.data.transactions.push({
            id: crypto.randomUUID(),
            type,
            amount: cents,
            category,
            account,
            date
        });

        this.save();
        return true;
    },

    removeTransaction(id) {
        this.data.transactions =
            this.data.transactions.filter(t => t.id !== id);
        this.save();
    },

    addPayment(amount, category, account, date) {
        const cents = Math.round(Number(amount) * 100);
        if (!Number.isSafeInteger(cents) || cents <= 0 || !category || !date || !["bank","cash"].includes(account)) return false;
        this.data.payments.push({id: crypto.randomUUID(), amount: cents, category, account, date});
        this.save();
        return true;
    },
    paid(id) {
        return this.data.transactions.find(t => t.paymentId === id);
    },
    togglePayment(id, date) {
        const p = this.data.payments.find(p => p.id === id);
        if (!p) return;
        if (this.paid(id)) {
            this.data.transactions = this.data.transactions.filter(t => t.paymentId !== id);
        } else {
            this.data.transactions.push({id: crypto.randomUUID(), paymentId: id, type: "expense", amount: p.amount, category: p.category, account: p.account, date});
        }
        this.save();
    },
    removePayment(id) {
        if (this.paid(id)) return;
        this.data.payments = this.data.payments.filter(p => p.id !== id);
        this.save();
    },
    total(type) {
        return this.data.transactions
            .filter(t => t.type === type)
            .reduce((sum, t) => sum + t.amount, 0) / 100;
    },

    accountBalance(account) {
        let balance = this.data[account];

        this.data.transactions
            .filter(t => t.account === account)
            .forEach(t => {
                balance += t.type === "income"
                    ? t.amount
                    : -t.amount;
            });

        return balance / 100;
    },

    balance() {
        return this.accountBalance("bank") +
               this.accountBalance("cash");
    },

    euro(amount) {
        return new Intl.NumberFormat("fi-FI", {
            style: "currency",
            currency: "EUR"
        }).format(amount);
    }
};

Finance.load();
Finance.remaining = function(d){return d.remaining - this.data.transactions.filter(t=>t.debtId===d.id).reduce((s,t)=>s+t.principal,0);};
Finance.addDebt = function(name, direction, original, remaining, monthly, date){
 const [o,r,m]=[original,remaining,monthly].map(x=>Math.round(x*100));
 if(!name || !['owe','owed'].includes(direction)||![o,r,m].every(Number.isSafeInteger)||o<=0||r<=0||r>o||m<0||!date)return false;
 this.data.debts.push({id:crypto.randomUUID(),name,direction,original:o,remaining:r,monthly:m,date});this.save();return true;
};
Finance.settleDebt=function(id,principal,interest,account,date,next){
 const d=this.data.debts.find(d=>d.id===id), p=Math.round(principal*100), i=Math.round(interest*100);
 if(!d||![p,i,p+i].every(Number.isSafeInteger)||p<0||i<0||p+i<=0||p>this.remaining(d)||!['bank','cash'].includes(account)||!date||!next)return false;
 this.data.transactions.push({id:crypto.randomUUID(),debtId:id,principal:p,interest:i,type:d.direction==='owe'?'expense':'income',amount:p+i,category:d.name,account,date,previousDue:d.date,nextDue:next});d.date=next;this.save();return true;
};
Finance.undoDebt=function(id){const t=this.data.transactions.find(t=>t.id===id&&t.debtId);if(!t)return false;const history=this.data.transactions.filter(x=>x.debtId===t.debtId);if(history.at(-1)!==t)return false;const d=this.data.debts.find(d=>d.id===t.debtId);if(!d)return false;d.date=t.previousDue;this.data.transactions=this.data.transactions.filter(x=>x.id!==id);this.save();return true;};
const originalRemove=Finance.removeTransaction;Finance.removeTransaction=function(id){const t=this.data.transactions.find(t=>t.id===id);if(t?.debtId)return this.undoDebt(id);return originalRemove.call(this,id);};

Finance.editTransaction=function(id,type,amount,category,account,date){const t=this.data.transactions.find(x=>x.id===id);const n=Math.round(amount*100);if(!t||t.debtId||t.paymentId||!Number.isSafeInteger(n)||n<=0||!category||!date||!['income','expense'].includes(type)||!['bank','cash'].includes(account))return false;Object.assign(t,{type,amount:n,category,account,date});this.save();return true;};
Finance.monthReport=function(month){const r={income:0,expense:0,end:this.data.bank+this.data.cash,categories:Object.create(null)};for(const t of this.data.transactions){const n=t.type==='income'?t.amount:-t.amount;if(t.date.slice(0,7)<=month)r.end+=n;if(t.date.slice(0,7)===month){r[t.type]+=t.amount;const k=t.type==='income'?'+ '+t.category:'− '+t.category;r.categories[k]=(r.categories[k]||0)+t.amount;}}return r;};
Finance.validBackup=function(d){const num=Number.isSafeInteger, str=x=>typeof x==='string'&&x.length>0, date=x=>str(x)&&/^\d{4}-\d{2}-\d{2}$/.test(x), acc=x=>['bank','cash'].includes(x), unique=a=>new Set(a.map(x=>x.id)).size===a.length;return !!d&&num(d.bank)&&num(d.cash)&&Array.isArray(d.transactions)&&Array.isArray(d.payments)&&Array.isArray(d.debts)&&d.transactions.every(t=>t&&str(t.id)&&['income','expense'].includes(t.type)&&num(t.amount)&&t.amount>0&&str(t.category)&&acc(t.account)&&date(t.date)&&(!t.paymentId||d.payments.some(p=>p&&p.id===t.paymentId))&&(!t.debtId||(num(t.principal)&&t.principal>=0&&num(t.interest)&&t.interest>=0&&t.amount===t.principal+t.interest&&date(t.previousDue)&&date(t.nextDue)&&d.debts.some(b=>b&&b.id===t.debtId))))&&d.payments.every(p=>p&&str(p.id)&&num(p.amount)&&p.amount>0&&str(p.category)&&acc(p.account)&&date(p.date))&&d.debts.every(b=>b&&str(b.id)&&str(b.name)&&['owe','owed'].includes(b.direction)&&num(b.original)&&num(b.remaining)&&num(b.monthly)&&b.original>=b.remaining&&b.remaining>=0&&b.monthly>=0&&date(b.date)&&d.transactions.filter(t=>t.debtId===b.id).reduce((s,t)=>s+t.principal,0)<=b.remaining)&&unique(d.transactions)&&unique(d.payments)&&unique(d.debts);};
// 1.5: monthly schedules and interest calculations.
Finance.nextMonth=function(date,day){const [y,m,d]=date.split('-').map(Number);const n=new Date(y,m,1);return n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(Math.min(day||d,new Date(n.getFullYear(),n.getMonth()+1,0).getDate())).padStart(2,'0');};
const addP15=Finance.addPayment;Finance.addPayment=function(a,c,acc,date,repeat=false){if(!addP15.call(this,a,c,acc,date))return false;const p=this.data.payments.at(-1);if(repeat){p.series=p.id;p.day=Number(date.slice(-2));}this.save();return true;};
Finance.generate=function(until){let changed=false;const groups=new Map();for(const p of this.data.payments){if(p.series&&(!groups.has(p.series)||groups.get(p.series).date<p.date))groups.set(p.series,p);}for(const p of groups.values()){if(p.stopped)continue;let date=this.nextMonth(p.date,p.day);for(let i=0;date<=until&&i<1200;i++,date=this.nextMonth(date,p.day)){if(!this.data.payments.some(x=>x.series===p.series&&x.date===date)){this.data.payments.push({...p,id:crypto.randomUUID(),date});changed=true;}}}if(changed)this.save();};
const removeP15=Finance.removePayment;Finance.removePayment=function(id){const p=this.data.payments.find(x=>x.id===id);if(p?.series&&!this.paid(id)){for(const x of this.data.payments)if(x.series===p.series)x.stopped=true;}return removeP15.call(this,id);};
Finance.quote=function(d,total){const rem=this.remaining(d),interest=Math.round(rem*(d.rate||0)/1200),fee=d.fee||0;const amount=Math.min(total,rem+interest+fee);return {principal:Math.max(0,amount-interest-fee),interest:Math.min(interest,amount),fee:Math.min(fee,Math.max(0,amount-interest)),amount};};
const addD15=Finance.addDebt;Finance.addDebt=function(n,dir,o,r,m,date,rate=0,fee=0){if(!Number.isFinite(rate)||rate<0||!Number.isFinite(fee)||fee<0)return false;if(!addD15.call(this,n,dir,o,r,m,date))return false;Object.assign(this.data.debts.at(-1),{rate,fee:Math.round(fee*100),day:Number(date.slice(-2))});this.save();return true;};

Finance.sortedTransactions=function(){return [...this.data.transactions].reverse().sort((a,b)=>b.date.localeCompare(a.date));};
Finance.breakdown=function(){const r={initial:this.data.bank+this.data.cash,ordinary:0,paid:0};for(const t of this.data.transactions)if(t.type==='expense')r[t.paymentId||t.debtId?'paid':'ordinary']+=t.amount;return r;};
