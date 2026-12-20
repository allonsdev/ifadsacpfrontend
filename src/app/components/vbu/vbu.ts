import { Component, OnInit, AfterViewInit } from '@angular/core';
import * as XLSX from 'xlsx';
import { HttpClient } from '@angular/common/http';
import Swal from 'sweetalert2';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
declare var $: any;
declare var bootstrap: any;

const apiUrl = environment.apiUrl;

interface UploadResponse {
  message: string;
  totalRecords: number;
  inserted: number;
  updated: number;
  failed: number;
  failedRecords: any[];
}

@Component({
  selector: 'benupload',
  templateUrl: './vbu.html',
})
export class Vbu implements OnInit, AfterViewInit {
  fileToUpload: File | null = null;
  failedRecords: any[] = [];
  uploadSummary: any = null;
  allVBU: any[] = [];
  summaryStats: any = null;
  selectedRecord: any = null;
  dataTable: any;

  columns = [
    { data: 'id',                  title: 'ID' },
    { data: 'hhdIdentifierNo',     title: 'HHD Identifier No' },
    { data: 'province',            title: 'Province' },
    { data: 'district',            title: 'District' },
    { data: 'ward',                title: 'Ward' },
    { data: 'village',             title: 'Village' },
    { data: 'name',                title: 'Name' },
    { data: 'surname',             title: 'Surname' },
    { data: 'sex',                 title: 'Sex' },
    { data: 'age',                 title: 'Age' },
    { data: 'dateOfBirth',         title: 'Date Of Birth' },
    { data: 'idNumber',            title: 'ID Number' },
    { data: 'contactNumber',       title: 'Contact Number' },
    { data: 'maritalStatus',       title: 'Marital Status' },
    { data: 'disability',          title: 'Disability' },
    { data: 'householdHeadSex',    title: 'Household Head Sex' },
    { data: 'vbuLandSize',         title: 'VBU Land Size' },
    { data: 'areaUnderProduction', title: 'Area Under Production' },
    { data: 'isVbuMember',         title: 'Is VBU Member' },
    { data: 'vbuName',             title: 'VBU Name' },
    { data: 'leadershipPosition',  title: 'Leadership Position' },
    { data: 'specifyPosition',     title: 'Specify Position' },
  ];

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.fetchAllVBU();
  }

  ngAfterViewInit() {}

  onFileChange(evt: any) {
    const target: DataTransfer = <DataTransfer>evt.target;
    if (target.files.length !== 1) return;
    this.fileToUpload = target.files[0];
    const reader: FileReader = new FileReader();
    reader.onload = (e: any) => {
      const wb: XLSX.WorkBook = XLSX.read(e.target.result, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      this.allVBU = this.mapDataToVBU(XLSX.utils.sheet_to_json(ws, { header: 1 }));
    };
    reader.readAsBinaryString(this.fileToUpload);
  }

  mapDataToVBU(data: any[]): any[] {
    return data.slice(1).map((row: any) => ({
      hhdIdentifierNo:      row[0],
      province:             row[1],
      district:             row[2],
      ward:                 row[3],
      village:              row[4],
      name:                 row[5],
      surname:              row[6],
      sex:                  row[7],
      age:                  row[8],
      dateOfBirth:          row[9],
      idNumber:             row[10],
      contactNumber:        row[11],
      maritalStatus:        row[12],
      disability:           row[13],
      householdHeadSex:     row[14],
      vbuLandSize:          row[15],
      areaUnderProduction:  row[16],
      isVbuMember:          row[17],
      vbuName:              row[18],
      leadershipPosition:   row[19],
      specifyPosition:      row[20],
    }));
  }

  buildSummary(data: any[]) {
    const total    = data.length;
    const male     = data.filter(r => (r.sex || '').toLowerCase().startsWith('m')).length;
    const female   = data.filter(r => (r.sex || '').toLowerCase().startsWith('f')).length;
    const disabled = data.filter(r => (r.disability || '').toLowerCase() === 'yes').length;
    const leaders  = data.filter(r => (r.leadershipPosition || '').toLowerCase() === 'yes').length;
    const members  = data.filter(r => (r.isVbuMember || '').toLowerCase() === 'yes').length;
    this.summaryStats = { total, male, female, disabled, leaders, members };
  }

  openPreview(record: any) {
    this.selectedRecord = record;
    setTimeout(() => {
      const el = document.getElementById('previewModal');
      if (el) new bootstrap.Modal(el).show();
    }, 0);
  }

  sendSelectedData() {
    if (!this.fileToUpload) {
      Swal.fire({ icon: 'error', title: 'No File Selected', text: 'Please select a file to upload.' });
      return;
    }
    const formData = new FormData();
    formData.append('file', this.fileToUpload, this.fileToUpload.name);

    this.http.post<UploadResponse>(`${apiUrl}/api/beneficiary/VBUExcelUpload`, formData)
      .pipe(catchError(err => {
        Swal.fire({ icon: 'error', title: 'Upload Failed', text: err.message || 'Error uploading file.' });
        return throwError(() => err);
      }))
      .subscribe(response => {
        this.failedRecords = response.failedRecords ?? [];
        this.uploadSummary = {
          totalRecords: response.totalRecords ?? (response.inserted + response.updated + response.failed),
          inserted:     response.inserted,
          updated:      response.updated,
          failed:       response.failed,
        };
        this.fetchAllVBU();
      });
  }

  deleteVBU(id: number, name: string) {
    Swal.fire({
      title: 'Are you sure?',
      icon: 'warning',
      showCancelButton: true,
      text: `Permanently delete VBU member: ${name}.`,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!',
    }).then(result => {
      if (!result.isConfirmed) return;
      this.http.delete(`${apiUrl}/api/beneficiary/DeleteVBU/${id}`)
        .pipe(catchError(err => {
          Swal.fire({ icon: 'error', title: 'Delete Failed', text: err.message });
          return throwError(() => err);
        }))
        .subscribe(() => {
          Swal.fire({ icon: 'success', title: 'Deleted!', text: 'VBU record deleted.' });
          this.fetchAllVBU();
        });
    });
  }

  fetchAllVBU() {
    this.http.get<any[]>(`${apiUrl}/api/beneficiary/GetVBU`)
      .pipe(catchError(err => {
        console.error('Error fetching VBU:', err);
        return throwError(() => err);
      }))
      .subscribe(data => {
        console.log('VBU data from API:', data);
        this.allVBU = data;
        this.buildSummary(data);
        if (!this.dataTable) {
          setTimeout(() => this.initializeDataTable(data), 1);
        } else {
          this.dataTable.clear().rows.add(data).draw();
        }
      });
  }

  private initializeDataTable(data: any[]) {
    if (!data || data.length === 0) {
      console.warn('No VBU data to display.');
      return;
    }

    const actionCols = [
      {
        data: null,
        title: 'Preview',
        defaultContent: '',
        createdCell: (cell: any, _: any, row: any) => {
          const btn = document.createElement('button');
          btn.className = 'btn btn-sm btn-outline-info me-1';
          btn.innerHTML = '<i class="fa fa-eye"></i>';
          btn.addEventListener('click', () => this.openPreview(row));
          cell.appendChild(btn);
        },
      },
      {
        data: null,
        title: 'Delete',
        defaultContent: '',
        createdCell: (cell: any, _: any, row: any) => {
          const btn = document.createElement('button');
          btn.className = 'btn btn-sm btn-danger';
          btn.innerHTML = '<i class="fa fa-trash"></i>';
          btn.addEventListener('click', () => this.deleteVBU(row.id, row.name));
          cell.appendChild(btn);
        },
      },
    ];

    this.dataTable = $('#dtVBU').DataTable({
      processing:  true,
      pagingType:  'full_numbers',
      pageLength:  10,
      data,
      columns:     [...this.columns, ...actionCols],
      dom:         'BfrtipP',
      buttons:     ['copy', 'print', 'excel', 'colvis'],
      initComplete: function (this: any) {
        const api       = this.api();
        const searchRow = document.createElement('tr');
        api.columns().every(function (this: any) {
          const col   = this;
          const th    = document.createElement('th');
          const input = document.createElement('input');
          input.placeholder = 'Search';
          input.className   = 'form-control form-control-sm';
          input.addEventListener('keyup', function (this: HTMLInputElement) {
            col.search(this.value).draw();
          });
          th.appendChild(input);
          searchRow.appendChild(th);
        });
        api.table().header().querySelector('tr').insertAdjacentElement('afterend', searchRow);
      },
    });
  }
}