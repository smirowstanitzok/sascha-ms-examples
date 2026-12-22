// src/model.ts
export interface Book {
  bookId: string;
  title: string;
  author: string;
}

export interface Member {
  memberId: string;
  name: string;
}

export interface Loan {
  branchId: string;
  loanId: string;
  bookId: string;
  memberId: string;
  dueDate: string;
}

export interface TableNames {
  books: string;
  members: string;
  loans: string;
}
