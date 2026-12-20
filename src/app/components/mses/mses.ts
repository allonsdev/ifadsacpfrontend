import { Component, OnInit, AfterViewInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import Swal from 'sweetalert2';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
declare var $: any;

const apiUrl = environment.apiUrl;

@Component({
  selector: 'mses',
  templateUrl: './mses.html',
})
export class IndividualmseComponent implements OnInit, AfterViewInit {
  currentUser: any;
  dataTable: any;

  constructor(private http: HttpClient) {}

  ngOnInit() {
    const data = localStorage.getItem('currentUser');
    this.currentUser = data ? JSON.parse(data) : null;
    this.getRegister();
  }

  ngAfterViewInit() {}

  public getRegister() {
    this.http
      .get<any[]>(`${apiUrl}/api/beneficiary/GetAllMSE`)
      .pipe(catchError(err => { console.error('Error fetching MSE data:', err); return throwError(() => err); }))
      .subscribe(data => {
        if (!this.dataTable) {
          setTimeout(() => this.initializeDataTable(data), 1);
        } else {
          this.dataTable.clear().rows.add(data).draw();
        }
      });
  }

  // ── Delete by NameOfBusiness + ContactPerson ──────────────────────────────
  deleteMSE(nameOfBusiness: string, contactPerson: string) {
    Swal.fire({
      title: 'Are you sure?',
      text: `This will permanently delete: ${nameOfBusiness} (Contact: ${contactPerson}).`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!',
      cancelButtonText: 'Cancel',
    }).then(result => {
      if (result.isConfirmed) {
        this.http
          .delete(`${apiUrl}/api/beneficiary/DeleteMSE/${encodeURIComponent(nameOfBusiness)}/${encodeURIComponent(contactPerson)}`)
          .pipe(catchError(err => {
            Swal.fire({ icon: 'error', title: 'Delete Failed', text: err.message || 'Error deleting record.' });
            return throwError(() => err);
          }))
          .subscribe(() => {
            Swal.fire({ icon: 'success', title: 'Deleted!', text: 'MSE record deleted successfully.' });
            this.getRegister();
          });
      }
    });
  }

  private initializeDataTable(data: any[]) {
    if (!data || data.length === 0) { console.error('No data available.'); return; }

    const columns: any[] = Object.keys(data[0]).map(key => ({ data: key, title: key }));

    const deleteColumn = {
      data: null,
      title: 'Action',
      defaultContent: '',
      createdCell: (cell: any, _cellData: any, rowData: any) => {
        const btn = document.createElement('button');
        btn.className = 'btn btn-sm btn-danger';
        btn.innerHTML = '<i class="fa fa-trash"></i>';
        btn.addEventListener('click', () => this.deleteMSE(rowData.nameOfBusiness, rowData.contactPerson));
        cell.appendChild(btn);
      },
    };

    this.dataTable = $('#dtMSEBeneficiaries').DataTable({
      processing: true,
      pagingType: 'full_numbers',
      pageLength: 10,
      data: data,
      columns: [...columns, deleteColumn],
      dom: 'BfrtipP',
      buttons: ['copy', 'print', 'excel', 'colvis'],
      initComplete: function (this: any) {
        const api = this.api();
        const headerRow = api.table().header().querySelector('tr');
        const searchRow = document.createElement('tr');
        api.columns().every(function (this: any) {
          const col = this;
          const th = document.createElement('th');
          const input = document.createElement('input');
          input.placeholder = 'Search';
          input.className = 'form-control form-control-sm';
          input.addEventListener('keyup', function (this: HTMLInputElement) { col.search(this.value).draw(); });
          th.appendChild(input);
          searchRow.appendChild(th);
        });
        headerRow.insertAdjacentElement('afterend', searchRow);
      },
    });
  }
}