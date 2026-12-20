const Finance = {
    data: {
        bank: 0,
        cash: 0,
        transactions: []
    },

    load() {
        const saved = localStorage.getItem("myFinanceData");
        if (saved) {
            this.data = JSON.parse(saved);
        }
    },

    save() {
        localStorage.setItem(
            "myFinanceData",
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
