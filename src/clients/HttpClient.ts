import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from "axios"
import { ENCODED_TOKEN_NAME } from "../models/Jwt"

export enum HTTP_STATUS_CODES {
    CONFLICT = 409,
    FORBIDDEN = 403,
    UNAUTHORIZED = 401
}

export const isHttpStatusError = (exception: unknown, statusCode: HTTP_STATUS_CODES): boolean => {
    return exception instanceof AxiosError && exception.response?.status === statusCode
}

const headers: Readonly<Record<string, string | boolean>> = {
    "Accept": "application/json",
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Credentials": true,
    "X-Requested-With": "XMLHttpRequest",
}

abstract class HttpBase {
    private _client: AxiosInstance | null = null

    protected get client(): AxiosInstance {
        return this._client ?? this.create()
    }

    private create(): AxiosInstance {
        this._client = axios.create({
            baseURL: process.env.NEXT_PUBLIC_API_URL,
            headers,
            withCredentials: true,
        })

        this._client.interceptors.request.use(this.injectToken, (error) => Promise.reject(error))
        this._client.interceptors.response.use((response) => response, this.onResponseError)

        return this._client
    }

    private injectToken(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
        const token = sessionStorage.getItem(ENCODED_TOKEN_NAME)

        if (token && config?.headers) {
            config.headers.Authorization = `Bearer ${token}`
        }
        
        return config
    }

    private onResponseError = (error: AxiosError): Promise<AxiosError> => {
        const authenticationFailed = isHttpStatusError(error, HTTP_STATUS_CODES.UNAUTHORIZED)
            || isHttpStatusError(error, HTTP_STATUS_CODES.FORBIDDEN)

        if (authenticationFailed && window.location.pathname !== '/login') {
            // Reload to clear the root error boundary and protected state after access is denied.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.href = '/login'
        }
        
        return Promise.reject(error);
    }
}

export abstract class HttpClient extends HttpBase {
    private _basePath: string

    constructor(basePath: string) {
        super()
        this._basePath = basePath
    }

    protected async get<Response>(url: string, params: object | null = null, signal?: AbortSignal): Promise<Response> {
        const response = await this.client.get<Response>(`${this._basePath}/${url}`, { params, signal })

        return response.data
    }

    protected async post<Body, Response>(url: string, body: Body, signal?: AbortSignal): Promise<Response> {
        const response = await this.client.post<Response>(`${this._basePath}/${url}`, body, { signal })

        return response.data
    }

    protected async put<Body, Response>(url: string, body: Body): Promise<Response> {
        const response = await this.client.put<Response>(`${this._basePath}/${url}`, body)

        return response.data
    }

    protected async delete<Body, Response>(url: string): Promise<Response> {
        const response = await this.client.delete<Response>(`${this._basePath}/${url}`)

        return response.data
    }
}
