import { Component, OnInit } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import Swal from 'sweetalert2';
const apiUrl = environment.apiUrl;

export class YouthBusinessUnit {
  id: number = 0;
  name: string = '';
  province: string = '';
  district: string = '';
  ward: string = '';
  village: string = '';
  latitude: number | null = null;
  longitude: number | null = null;
  numberOfHouseholds: number | null = null;
  numberOfIndividuals: number | null = null;
  men: number | null = null;
  women: number | null = null;
  youth: number | null = null;

  isValid(): boolean {
    return this.name !== '' &&
      this.province !== '' &&
      this.district !== '' &&
      this.ward !== '' &&
      this.village !== '' &&
      this.latitude !== null &&
      this.longitude !== null &&
      this.numberOfHouseholds !== null &&
      this.numberOfIndividuals !== null &&
      this.men !== null &&
      this.women !== null &&
      this.youth !== null;
  }

  clear(): void {
    this.id = 0;
    this.name = '';
    this.province = '';
    this.district = '';
    this.ward = '';
    this.village = '';
    this.latitude = null;
    this.longitude = null;
    this.numberOfHouseholds = null;
    this.numberOfIndividuals = null;
    this.men = null;
    this.women = null;
    this.youth = null;
  }
}

@Component({
  selector: 'app-ybus',
  templateUrl: './ybus.html'
})
export class YbusComponent implements OnInit {
  currentUser: any;

  // ---- list state ----
  ybus: YouthBusinessUnit[] = [];

  // ---- modal/form state ----
  ybu: YouthBusinessUnit = new YouthBusinessUnit();

  filteredDistricts: any[] = [];
  districts: any[] = [];
  provinces: any[] = [];
  wards: any[] = [];
  filteredWards: any[] = [];

  constructor(private http: HttpClient) { }

  ngOnInit(): void {
    var data = localStorage.getItem('currentUser');
    this.currentUser = data ? JSON.parse(data) : null;
    this.getAllParameters();
    this.getAllYouthBusinessUnits();
  }

  // ===================== LIST =====================

  getAllYouthBusinessUnits(): void {
    this.http.get<YouthBusinessUnit[]>(`${apiUrl}/BusinessUnit/GetAllYBU`).subscribe(
      (response) => {
        this.ybus = response;
      },
      (error) => {
        console.error("Error occurred:", error);
      }
    );
  }

  openAddModal(): void {
    this.ybu = new YouthBusinessUnit();
    this.filteredDistricts = [];
    this.filteredWards = [];
  }

  openEditModal(ybu: YouthBusinessUnit): void {
    this.ybu = Object.assign(new YouthBusinessUnit(), ybu);

    const provinceId = this.provinces.find((p) => p.Name === this.ybu.province)?.Id;
    this.filteredDistricts = this.districts.filter((d: { ProvinceId: any; }) => d.ProvinceId == provinceId);

    const districtId = this.districts.find((d) => d.Name === this.ybu.district)?.Id;
    this.filteredWards = this.wards.filter((w: { DistrictId: any; }) => w.DistrictId == districtId);
  }

  deleteYouthBusinessUnit(id: number): void {
    Swal.fire({
      title: "Are you sure?",
      text: "This record will be permanently deleted.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete it",
      cancelButtonText: "Cancel"
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.delete<any>(`${apiUrl}/BusinessUnit/DeleteYBU/${id}`).subscribe(
          () => {
            this.getAllYouthBusinessUnits();
            Swal.fire({
              icon: "success",
              title: "Youth Business Unit",
              text: "Record Deleted Successfully",
            });
          },
          (error) => {
            Swal.fire({
              icon: "error",
              title: "Youth Business Unit",
              text: "Error deleting record",
            });
          }
        );
      }
    });
  }

  // ===================== MODAL / FORM =====================

  onProvinceSelect(event: any) {
    const id = this.provinces.find((province) => province.Name === event.target.value)?.Id;
    this.filteredDistricts = this.districts.filter((d: { ProvinceId: any; }) => d.ProvinceId == id);
  }

  onDistrictSelect(event: any) {
    const id = this.districts.find((district) => district.Name === event.target.value)?.Id;
    this.filteredWards = this.wards.filter((d: { DistrictId: any; }) => d.DistrictId == id);
  }

  createYouthBusinessUnit(): void {
    if (!this.ybu.isValid()) {
      Swal.fire({
        icon: "success",
        title: "Youth Business Units",
        text: "Please fill out all required fields.",
      });
      return;
    }

    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });

    this.http.post<any>(`${apiUrl}/BusinessUnit/AddYBU`, this.ybu, { headers }).subscribe(
      (response) => {
        this.getAllYouthBusinessUnits();
        this.ybu.clear();
        Swal.fire({
          icon: "success",
          title: "Youth Business Unit",
          text: "Record Saved Successfully",
        });
      },
      (error) => {
        Swal.fire({
          icon: "error",
          title: "Youth Business Unit",
          text: `${error.error && error.error}`,
        });
      }
    );
  }

  updateYouthBusinessUnit(): void {
    if (this.ybu.id == 0 ||
      this.ybu.name === '' ||
      this.ybu.province === '' ||
      this.ybu.district === '' ||
      this.ybu.ward === '' ||
      this.ybu.village === '' ||
      this.ybu.latitude === null ||
      this.ybu.longitude === null ||
      this.ybu.numberOfHouseholds === null ||
      this.ybu.numberOfIndividuals === null ||
      this.ybu.men === null ||
      this.ybu.women === null ||
      this.ybu.youth === null) {
      Swal.fire({
        icon: "success",
        title: "Youth Business Units",
        text: "Please fill out all required fields.",
      });
      return;
    }
    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });

    this.http.put<any>(`${apiUrl}/BusinessUnit/UpdateYBU/${this.ybu.id}`, this.ybu, { headers }).subscribe(
      (response) => {
        this.getAllYouthBusinessUnits();
        Swal.fire({
          icon: "success",
          title: "Youth Business Unit",
          text: "Record Saved Successfully",
        });
      },
      (error) => {
        Swal.fire({
          icon: "error",
          title: "Youth Business Unit",
          text: "Error saving record",
        });
      }
    );
  }

  // ===================== LOOKUPS =====================

  getAllParameters(): void {
    this.http.get(`${apiUrl}/Parameter/luDistricts`)
      .subscribe(
        (response: any) => {
          this.districts = JSON.parse(response);
        },
        (error) => {
          console.error("Error occurred:", error);
        }
      );
    this.http.get(`${apiUrl}/Parameter/luProvinces`)
      .subscribe(
        (response: any) => {
          this.provinces = JSON.parse(response);
        },
        (error) => {
          console.error("Error occurred:", error);
        }
      );
    this.http.get(`${apiUrl}/Parameter/luWards`)
      .subscribe(
        (response: any) => {
          this.wards = JSON.parse(response);
        },
        (error) => {
          console.error("Error occurred:", error);
        }
      );
  }

}