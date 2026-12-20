import { Component, OnInit } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient } from '@angular/common/http';
import Swal from 'sweetalert2';
declare var $: any;
declare var bootstrap: any;

const apiUrl = environment.apiUrl;

@Component({
  selector: 'irrigationschemes',
  templateUrl: './irrigationschemes.component.html'
})
export class IrrigationschemesComponent implements OnInit {
  currentUser: any;
  dataTable: any;
  summaryStats: any = null;
  selectedRecord: any = null;

  editRecord: any = {
    province: '', district: '', ward: '', firstName: '', surname: '',
    genderOfRegisteredPerson: '', yearOfBirth: '', youthStatus: '', maritalStatus: '',
    contactNumber: '', genderOfHouseholdHead: '', pwD: '', familySize: null,
    male: null, female: null, imcPosition: '', leadershipPosition: '',
    nameOfChairperson: '', contactNumberOfChairperson: '',
    householdIdentifier: '', irrigationScheme: ''
  };
  isEditing = false;
  editLoading = false;

  constructor(private http: HttpClient) {}

  ngOnInit() {
    const data = localStorage.getItem('currentUser');
    this.currentUser = data ? JSON.parse(data) : null;
    this.getRegister();
  }

  public getRegister() {
    this.http.get<any[]>(`${apiUrl}/IrrigationScheme`).subscribe(
      (data: any[]) => {
        this.buildSummary(data);
        if (!this.dataTable) {
          setTimeout(() => this.initializeDataTable(data), 1);
        } else {
          this.dataTable.clear().rows.add(data).draw();
        }
      },
      (error) => console.error('Error fetching data:', error)
    );
  }

  buildSummary(data: any[]) {
    const total = data.length;
    const male = data.filter(r =>
      (r.genderOfRegisteredPerson || r.gender || '').toLowerCase().startsWith('m')).length;
    const female = data.filter(r =>
      (r.genderOfRegisteredPerson || r.gender || '').toLowerCase().startsWith('f')).length;
    const disabled = data.filter(r =>
      (r.pwD || r.pwdStatus || '').toLowerCase() === 'yes').length;
    const youth = data.filter(r =>
      (r.youthStatus || '').toLowerCase() === 'yes').length;
    const totalMale = data.reduce((s, r) => s + (Number(r.male) || 0), 0);
    const totalFemale = data.reduce((s, r) => s + (Number(r.female) || 0), 0);
    this.summaryStats = { total, male, female, disabled, youth, totalMale, totalFemale };
  }

  openPreview(record: any) {
    this.selectedRecord = record;
    setTimeout(() => {
      const el = document.getElementById('previewModal');
      if (el) new bootstrap.Modal(el).show();
    }, 0);
  }

  openEdit(record: any) {
    this.isEditing = true;
    this.editRecord = { ...record };
    setTimeout(() => {
      const el = document.getElementById('editModal');
      if (el) new bootstrap.Modal(el).show();
    }, 0);
  }

  openAddNew() {
    this.isEditing = false;
    this.editRecord = {
      province: '', district: '', ward: '', firstName: '', surname: '',
      genderOfRegisteredPerson: '', yearOfBirth: '', youthStatus: '', maritalStatus: '',
      contactNumber: '', genderOfHouseholdHead: '', pwD: '', familySize: null,
      male: null, female: null, imcPosition: '', leadershipPosition: '',
      nameOfChairperson: '', contactNumberOfChairperson: '',
      householdIdentifier: '', irrigationScheme: ''
    };
    setTimeout(() => {
      const el = document.getElementById('editModal');
      if (el) new bootstrap.Modal(el).show();
    }, 0);
  }

  saveRecord() {
    if (this.isEditing) {
      const { householdIdentifier, irrigationScheme } = this.editRecord;
      this.editLoading = true;
      this.http.put(
        `${apiUrl}/api/beneficiary/UpdateIrrigation/${encodeURIComponent(householdIdentifier)}/${encodeURIComponent(irrigationScheme)}`,
        this.editRecord
      ).subscribe({
        next: () => {
          this.editLoading = false;
          bootstrap.Modal.getInstance(document.getElementById('editModal'))?.hide();
          Swal.fire({ icon: 'success', title: 'Updated', text: 'Irrigation scheme updated successfully.' });
          this.getRegister();
        },
        error: (err) => {
          this.editLoading = false;
          Swal.fire({ icon: 'error', title: 'Update Failed', text: err.message });
        }
      });
    } else {
      this.editLoading = true;
      this.http.post(`${apiUrl}/IrrigationScheme`, this.editRecord).subscribe({
        next: () => {
          this.editLoading = false;
          bootstrap.Modal.getInstance(document.getElementById('editModal'))?.hide();
          Swal.fire({ icon: 'success', title: 'Created', text: 'Irrigation scheme created successfully.' });
          this.getRegister();
        },
        error: (err) => {
          this.editLoading = false;
          Swal.fire({ icon: 'error', title: 'Create Failed', text: err.message });
        }
      });
    }
  }

  private initializeDataTable(data: any[]) {
    if (!data || data.length === 0) { console.error('No data available.'); return; }

    const columns: any[] = Object.keys(data[0]).map(key => ({
      data: key, title: key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase())
    }));

    const actionCols = [
      {
        data: null, title: 'Preview', defaultContent: '',
        createdCell: (cell: any, _: any, row: any) => {
          const btn = document.createElement('button');
          btn.className = 'btn btn-sm btn-outline-info me-1';
          btn.innerHTML = '<i class="fa fa-eye"></i>';
          btn.addEventListener('click', () => this.openPreview(row));
          cell.appendChild(btn);
        }
      },
      {
        data: null, title: 'Edit', defaultContent: '',
        createdCell: (cell: any, _: any, row: any) => {
          if (!this.currentUser?.permissions?.includes('AddOrEditIrrigationScheme')) return;
          const btn = document.createElement('button');
          btn.className = 'btn btn-sm btn-outline-secondary me-1';
          btn.innerHTML = '<i class="fa fa-pencil"></i>';
          btn.addEventListener('click', () => this.openEdit(row));
          cell.appendChild(btn);
        }
      },
      {
        data: null, title: 'Delete', defaultContent: '',
        createdCell: (cell: any, _: any, row: any) => {
          const btn = document.createElement('button');
          btn.className = 'btn btn-sm btn-danger';
          btn.innerHTML = '<i class="fa fa-trash"></i>';
          btn.addEventListener('click', () => {
            Swal.fire({
              title: 'Are you sure?', icon: 'warning', showCancelButton: true,
              confirmButtonColor: '#d33', cancelButtonColor: '#3085d6',
              confirmButtonText: 'Yes, delete it!'
            }).then(result => {
              if (!result.isConfirmed) return;
              this.http.delete(`${apiUrl}/IrrigationScheme/${row.id}`).subscribe({
                next: () => { this.getRegister(); Swal.fire({ icon: 'success', title: 'Deleted', text: 'Record deleted successfully.' }); },
                error: () => Swal.fire({ icon: 'error', title: 'Error', text: 'Error while deleting record.' })
              });
            });
          });
          cell.appendChild(btn);
        }
      }
    ];

    const dtOptions: any = {
      processing: true, pagingType: 'full_numbers', pageLength: 10,
      data, columns: [...actionCols, ...columns],
      dom: 'BfrtipP', buttons: ['copy', 'print', 'excel', 'colvis'],
      initComplete: function (this: any) {
        const api = this.api();
        const searchRow = document.createElement('tr');
        api.columns().every(function (this: any) {
          const col = this; const th = document.createElement('th');
          const input = document.createElement('input');
          input.placeholder = 'Search'; input.className = 'form-control form-control-sm';
          input.addEventListener('keyup', function (this: HTMLInputElement) { col.search(this.value).draw(); });
          th.appendChild(input); searchRow.appendChild(th);
        });
        api.table().header().querySelector('tr').insertAdjacentElement('afterend', searchRow);
      }
    };

    this.dataTable = $('#dtIrrigationScheme').DataTable(dtOptions);
  }

  // kept for template backward compat
  addnew() { this.openAddNew(); }
}