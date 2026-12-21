import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="container page narrow center">
      <h1>找不到這個頁面</h1>
      <p className="lead">行程可能已經下架或網址有誤。</p>
      <p>
        <Link href="/tours" className="btn btn-primary">
          看所有行程
        </Link>
      </p>
    </div>
  )
}
